// Internal-only database steps for password login. Nothing here is reachable
// from a browser; passwordAuth.ts (Node) calls these after doing the hashing.
import { v } from "convex/values";
import { internalMutation, internalQuery } from "./_generated/server";
import type { QueryCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { getAuthenticatedUser, requireSuperAdmin } from "./employees";

export const MAX_FAILED = 5;
export const LOCK_MS = 15 * 60 * 1000;
const SESSION_MS = 24 * 60 * 60 * 1000;

async function credFor(ctx: QueryCtx, employeeId: Id<"employees">) {
  return await ctx.db
    .query("credentials")
    .withIndex("by_employeeId", (q) => q.eq("employeeId", employeeId))
    .unique();
}

// Finds the one active employee whose email AND employee ID both match.
export const getLoginTarget = internalQuery({
  args: { email: v.string(), employeeId: v.string() },
  handler: async (ctx, args) => {
    const employee = await ctx.db
      .query("employees")
      .withIndex("by_email", (q) => q.eq("email", args.email))
      .unique();
    if (!employee || !employee.isActive) return null;
    if (employee.employeeId.trim().toLowerCase() !== args.employeeId) return null;
    const cred = await credFor(ctx, employee._id);
    if (!cred) return null; // never invited
    return {
      employeeDocId: employee._id,
      hash: cred.hash,
      locked: !!cred.lockedUntil && Date.now() < cred.lockedUntil,
    };
  },
});

export const recordFailure = internalMutation({
  args: { employeeDocId: v.id("employees") },
  handler: async (ctx, args) => {
    const cred = await credFor(ctx, args.employeeDocId);
    if (!cred) return;
    const failed = cred.failedCount + 1;
    if (failed >= MAX_FAILED) {
      await ctx.db.patch(cred._id, { failedCount: 0, lockedUntil: Date.now() + LOCK_MS });
    } else {
      await ctx.db.patch(cred._id, { failedCount: failed });
    }
  },
});

export const completeLogin = internalMutation({
  args: { employeeDocId: v.id("employees") },
  handler: async (ctx, args) => {
    const employee = await ctx.db.get(args.employeeDocId);
    const cred = await credFor(ctx, args.employeeDocId);
    if (!employee || !employee.isActive || !cred) return null;

    await ctx.db.patch(cred._id, { failedCount: 0, lockedUntil: undefined });

    // One active session per employee
    const old = await ctx.db
      .query("sessions")
      .withIndex("by_employeeId", (q) => q.eq("employeeId", employee._id))
      .collect();
    for (const s of old) await ctx.db.delete(s._id);

    const token = crypto.randomUUID() + "-" + crypto.randomUUID();
    await ctx.db.insert("sessions", {
      employeeId: employee._id,
      token,
      expiresAt: Date.now() + SESSION_MS,
    });
    return {
      token,
      mustChangePassword: cred.mustChange,
      employee: {
        _id: employee._id,
        name: employee.name,
        email: employee.email,
        department: employee.department,
        employeeId: employee.employeeId,
        role: employee.role,
      },
    };
  },
});

// For changing your own password: who owns this session, and their current hash.
export const sessionCredential = internalQuery({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    const session = await ctx.db
      .query("sessions")
      .withIndex("by_token", (q) => q.eq("token", args.token))
      .unique();
    if (!session || Date.now() > session.expiresAt) return null;
    const employee = await ctx.db.get(session.employeeId);
    if (!employee || !employee.isActive) return null;
    const cred = await credFor(ctx, employee._id);
    if (!cred) return null;
    return {
      employeeDocId: employee._id,
      hash: cred.hash,
      locked: !!cred.lockedUntil && Date.now() < cred.lockedUntil,
      email: employee.email,
      employeeId: employee.employeeId,
    };
  },
});

// Super admin only, and never for yourself (use "change password" for that).
export const checkAdminTarget = internalQuery({
  args: { token: v.string(), targetEmployeeId: v.id("employees") },
  handler: async (ctx, args) => {
    const admin = await getAuthenticatedUser(ctx, args.token);
    requireSuperAdmin(admin);
    const target = await ctx.db.get(args.targetEmployeeId);
    if (!target) return { ok: false as const, error: "EMPLOYEE_NOT_FOUND" };
    if (target._id === admin._id)
      return { ok: false as const, error: "Use Change Password for your own account." };
    if (!target.isActive)
      return { ok: false as const, error: "That account is deactivated. Reactivate it first." };
    return { ok: true as const, employeeDocId: target._id };
  },
});

export const getEmployeeByEmail = internalQuery({
  args: { email: v.string() },
  handler: async (ctx, args) => {
    const e = await ctx.db
      .query("employees")
      .withIndex("by_email", (q) => q.eq("email", args.email))
      .unique();
    return e ? e._id : null;
  },
});

// Stores a new hash and signs the person out everywhere (except keepToken).
export const applyPassword = internalMutation({
  args: {
    employeeDocId: v.id("employees"),
    hash: v.string(),
    mustChange: v.boolean(),
    keepToken: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const cred = await credFor(ctx, args.employeeDocId);
    const fields = {
      hash: args.hash,
      mustChange: args.mustChange,
      failedCount: 0,
      lockedUntil: undefined,
      updatedAt: Date.now(),
    };
    if (cred) await ctx.db.patch(cred._id, fields);
    else await ctx.db.insert("credentials", { employeeId: args.employeeDocId, ...fields });

    const sessions = await ctx.db
      .query("sessions")
      .withIndex("by_employeeId", (q) => q.eq("employeeId", args.employeeDocId))
      .collect();
    for (const s of sessions) {
      if (s.token !== args.keepToken) await ctx.db.delete(s._id);
    }
  },
});
