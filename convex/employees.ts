import { mutation, query, internalMutation } from "./_generated/server";
import type { QueryCtx, MutationCtx } from "./_generated/server";
import { v, ConvexError } from "convex/values";
import { departmentValues } from "./schema";

// ─── RBAC Helper ────────────────────────────────────────────────
export async function getAuthenticatedUser(
  ctx: QueryCtx | MutationCtx,
  token: string
) {
  const session = await ctx.db
    .query("sessions")
    .withIndex("by_token", (q) => q.eq("token", token))
    .unique();

  if (!session || Date.now() > session.expiresAt) {
    throw new ConvexError("UNAUTHORIZED: Session expired or invalid.");
  }

  const employee = await ctx.db.get(session.employeeId);
  if (!employee || !employee.isActive) {
    throw new ConvexError("ACCOUNT_DEACTIVATED");
  }

  return employee;
}

type Who = { department: string; role?: string };

// Two admin tiers, used everywhere so the rules can't drift apart:
//  • Super admin  = department "Admin" or role "SuperAdmin". Manages people
//    and the permissions matrix, and can edit every task standard.
//  • Admin        = a super admin, or role "Admin". Can edit/delete stores and
//    see the employee directory. Role "Admin" may only edit task standards
//    for their own department.
export function isSuperAdmin(e: Who): boolean {
  return e.department === "Admin" || e.role === "SuperAdmin";
}
export function isAdminUser(e: Who): boolean {
  return isSuperAdmin(e) || e.role === "Admin";
}
export function requireSuperAdmin(e: Who) {
  if (!isSuperAdmin(e)) throw new ConvexError("FORBIDDEN: Requires Admin access.");
}

export function enforceDepartment(employee: Who, allowed: string[]) {
  if (isAdminUser(employee)) return; // Admin bypass
  if (!allowed.includes(employee.department)) {
    throw new ConvexError(
      `FORBIDDEN: Requires ${allowed.join(" or ")} access.`
    );
  }
}

// ─── Upsert Employee (webhook target) ───────────────────────────
// Internal: only the signed webhook in http.ts can reach this (never the browser).
// It never touches role, so it can't grant admin rights.
export const upsertCachedEmployee = internalMutation({
  args: {
    employeeId: v.string(),
    name: v.string(),
    email: v.string(),
    phone: v.string(),
    department: departmentValues,
    isActive: v.boolean(),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("employees")
      .withIndex("by_employeeId", (q) => q.eq("employeeId", args.employeeId))
      .unique();

    if (existing) {
      await ctx.db.patch(existing._id, {
        name: args.name,
        email: args.email.toLowerCase().trim(),
        phone: args.phone,
        department: args.department,
        isActive: args.isActive,
      });
      return existing._id;
    } else {
      return await ctx.db.insert("employees", {
        employeeId: args.employeeId,
        name: args.name,
        email: args.email.toLowerCase().trim(),
        phone: args.phone,
        department: args.department,
        isActive: args.isActive,
      });
    }
  },
});

// ─── Seed first Super Admin (one-off setup helper) ──────────────
// Internal: can't be called from the browser. Run it yourself from a trusted
// terminal, e.g.:
//   npx convex run employees:seedDemoEmployee '{"email":"you@thirdwavecoffee.in","name":"Your Name"}'
export const seedDemoEmployee = internalMutation({
  args: { email: v.string(), name: v.string() },
  handler: async (ctx, args) => {
    const email = args.email.toLowerCase().trim();
    const existing = await ctx.db
      .query("employees")
      .withIndex("by_email", (q) => q.eq("email", email))
      .unique();

    // Seed task standards if empty
    const standards = await ctx.db.query("task_standards").collect();
    if (standards.length === 0) {
      const defaultTemplates = [
        { department: "Legal", taskName: "Agreement Signing", offsetDays: 15 },
        { department: "Legal", taskName: "Operating License", offsetDays: 45 },
        { department: "Finance", taskName: "Commercial Disbursements", offsetDays: 20 },
        { department: "Projects", taskName: "Civil Work", offsetDays: 35 },
        { department: "Projects", taskName: "Electrical & Plumbing", offsetDays: 40 },
        { department: "Projects", taskName: "Interior & Fitouts", offsetDays: 45 },
        { department: "SupplyChain", taskName: "Equipment Sourcing", offsetDays: 40 },
        { department: "SupplyChain", taskName: "Inventory Sourcing", offsetDays: 45 },
        { department: "HR", taskName: "Staff Recruitment", offsetDays: 35 },
        { department: "Training", taskName: "Staff Training", offsetDays: 45 },
        { department: "NSO_Ops", taskName: "Operations Handover", offsetDays: 50 },
        { department: "NSO_Ops", taskName: "Operational Dry Run", offsetDays: 55 },
      ];
      for (const tpl of defaultTemplates) {
        await ctx.db.insert("task_standards", {
          department: tpl.department,
          taskName: tpl.taskName,
          offsetDays: tpl.offsetDays,
        });
      }
    }

    if (existing) {
      await ctx.db.patch(existing._id, {
        role: "SuperAdmin",
        designation: "Super Admin",
      });
      return existing._id;
    }

    return await ctx.db.insert("employees", {
      employeeId: "EMP001",
      name: args.name,
      email,
      phone: "", // fill in later from the Users tab
      department: "Admin",
      role: "SuperAdmin",
      designation: "Super Admin",
      isActive: true,
    });
  },
});

// ─── List All Employees (Admin only: contains phone numbers) ────────────────────────────
export const listAll = query({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    const user = await getAuthenticatedUser(ctx, args.token);
    if (!isAdminUser(user)) {
      throw new ConvexError("FORBIDDEN: Requires Admin access.");
    }
    return await ctx.db.query("employees").collect();
  },
});

// ─── Create Employee (Admin only) ───────────────────────────────
export const createEmployee = mutation({
  args: {
    token: v.string(),
    employeeId: v.string(),
    name: v.string(),
    email: v.string(),
    phone: v.string(),
    department: departmentValues,
    role: v.union(v.literal("SuperAdmin"), v.literal("Admin"), v.literal("Creator"), v.literal("Editor"), v.literal("Viewer")),
    designation: v.string(),
  },
  handler: async (ctx, args) => {
    const adminUser = await getAuthenticatedUser(ctx, args.token);
    requireSuperAdmin(adminUser);

    const emailClean = args.email.toLowerCase().trim();
    const existing = await ctx.db
      .query("employees")
      .withIndex("by_email", (q) => q.eq("email", emailClean))
      .unique();
    if (existing) {
      throw new ConvexError("EMPLOYEE_EMAIL_ALREADY_EXISTS");
    }

    return await ctx.db.insert("employees", {
      employeeId: args.employeeId,
      name: args.name,
      email: emailClean,
      phone: args.phone,
      department: args.department,
      role: args.role,
      designation: args.designation,
      isActive: true,
    });
  },
});

// ─── Update Employee Role/Metadata (Admin only) ──────────────────
export const updateRole = mutation({
  args: {
    token: v.string(),
    targetEmployeeId: v.id("employees"),
    name: v.string(),
    email: v.string(),
    phone: v.string(),
    department: departmentValues,
    role: v.union(v.literal("SuperAdmin"), v.literal("Admin"), v.literal("Creator"), v.literal("Editor"), v.literal("Viewer")),
    designation: v.string(),
    isActive: v.boolean(),
  },
  handler: async (ctx, args) => {
    const adminUser = await getAuthenticatedUser(ctx, args.token);
    requireSuperAdmin(adminUser);

    const existing = await ctx.db.get(args.targetEmployeeId);
    if (!existing) {
      throw new ConvexError("EMPLOYEE_NOT_FOUND");
    }

    // Nobody can change their own access (role, department, active flag).
    // Another super admin has to do it. This also stops an admin locking
    // themselves out, or quietly promoting themselves.
    if (existing._id === adminUser._id) {
      if (
        args.role !== (existing.role ?? "Viewer") || // UI shows a missing role as Viewer
        args.department !== existing.department ||
        args.isActive !== existing.isActive
      ) {
        throw new ConvexError(
          "FORBIDDEN: You can't change your own role, department or active status."
        );
      }
    }

    // An email change must not collide with another employee's login
    const emailClean = args.email.toLowerCase().trim();
    if (emailClean !== existing.email) {
      const clash = await ctx.db
        .query("employees")
        .withIndex("by_email", (q) => q.eq("email", emailClean))
        .first();
      if (clash) throw new ConvexError("EMPLOYEE_EMAIL_ALREADY_EXISTS");
    }

    await ctx.db.patch(args.targetEmployeeId, {
      name: args.name,
      email: emailClean,
      phone: args.phone,
      department: args.department,
      role: args.role,
      designation: args.designation,
      isActive: args.isActive,
    });

    return args.targetEmployeeId;
  },
});

// ─── Get Role/Designation Permissions ───────────────────────────
export const getPermissions = query({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    await getAuthenticatedUser(ctx, args.token);
    return await ctx.db.query("role_permissions").collect();
  },
});

// ─── Update Role/Designation Permissions (Admin only) ───────────
export const updatePermission = mutation({
  args: {
    token: v.string(),
    designationOrRole: v.string(),
    canCreateStore: v.boolean(),
    canLockSam: v.boolean(),
    canUpdateTasks: v.boolean(),
    canToggleComplete: v.boolean(),
    canEditSettings: v.boolean(),
  },
  handler: async (ctx, args) => {
    const adminUser = await getAuthenticatedUser(ctx, args.token);
    requireSuperAdmin(adminUser);

    const existing = await ctx.db
      .query("role_permissions")
      .withIndex("by_role", (q) => q.eq("designationOrRole", args.designationOrRole))
      .unique();

    if (existing) {
      await ctx.db.patch(existing._id, {
        canCreateStore: args.canCreateStore,
        canLockSam: args.canLockSam,
        canUpdateTasks: args.canUpdateTasks,
        canToggleComplete: args.canToggleComplete,
        canEditSettings: args.canEditSettings,
      });
      return existing._id;
    } else {
      return await ctx.db.insert("role_permissions", {
        designationOrRole: args.designationOrRole,
        canCreateStore: args.canCreateStore,
        canLockSam: args.canLockSam,
        canUpdateTasks: args.canUpdateTasks,
        canToggleComplete: args.canToggleComplete,
        canEditSettings: args.canEditSettings,
      });
    }
  },
});

// ─── List Task Standards ──────────────────────────────────────────
export const listStandards = query({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    await getAuthenticatedUser(ctx, args.token); // Any logged in user can view standards
    return await ctx.db.query("task_standards").collect();
  },
});

// ─── Update Task Standard (Admin/SuperAdmin only) ──────────
export const updateStandard = mutation({
  args: {
    token: v.string(),
    standardId: v.id("task_standards"),
    department: v.optional(v.string()),
    taskName: v.optional(v.string()),
    offsetDays: v.optional(v.number()),
    description: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await getAuthenticatedUser(ctx, args.token);

    const standard = await ctx.db.get(args.standardId);
    if (!standard) throw new ConvexError("STANDARD_NOT_FOUND");

    const isSuper = isSuperAdmin(user);
    const isDeptAdmin = user.role === "Admin" && user.department === standard.department;

    if (!isSuper && !isDeptAdmin) {
      throw new ConvexError("FORBIDDEN: You must be an Admin/SuperAdmin to modify standard timelines.");
    }

    const patchData: any = {};
    if (args.offsetDays !== undefined) patchData.offsetDays = args.offsetDays;
    if (args.taskName !== undefined) patchData.taskName = args.taskName;
    if (args.description !== undefined) patchData.description = args.description;
    
    if (args.department !== undefined) {
      if (!isSuper && args.department !== user.department) {
        throw new ConvexError("FORBIDDEN: You cannot assign standards to another department.");
      }
      patchData.department = args.department;
    }

    await ctx.db.patch(args.standardId, patchData);
    return args.standardId;
  },
});

// ─── Create Task Standard (Admin/SuperAdmin only) ──────────────
export const createStandard = mutation({
  args: {
    token: v.string(),
    department: v.string(),
    taskName: v.string(),
    offsetDays: v.number(),
    description: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await getAuthenticatedUser(ctx, args.token);

    const isSuper = isSuperAdmin(user);
    const isDeptAdmin = user.role === "Admin" && user.department === args.department;

    if (!isSuper && !isDeptAdmin) {
      throw new ConvexError("FORBIDDEN: You must be an Admin/SuperAdmin to create a task standard.");
    }

    return await ctx.db.insert("task_standards", {
      department: args.department,
      taskName: args.taskName,
      offsetDays: args.offsetDays,
      description: args.description || "",
    });
  },
});

// ─── Delete Task Standard (Admin/SuperAdmin only) ──────────────────
export const deleteStandard = mutation({
  args: {
    token: v.string(),
    standardId: v.id("task_standards"),
  },
  handler: async (ctx, args) => {
    const user = await getAuthenticatedUser(ctx, args.token);

    const standard = await ctx.db.get(args.standardId);
    if (!standard) throw new ConvexError("STANDARD_NOT_FOUND");

    const isSuper = isSuperAdmin(user);
    const isDeptAdmin = user.role === "Admin" && user.department === standard.department;

    if (!isSuper && !isDeptAdmin) {
      throw new ConvexError("FORBIDDEN: You must be an Admin/SuperAdmin to delete this task standard.");
    }

    await ctx.db.delete(args.standardId);
    return args.standardId;
  },
});


