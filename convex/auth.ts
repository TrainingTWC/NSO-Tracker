import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

// Login itself (employee ID + email + password) lives in passwordAuth.ts, which
// runs on Node so it can use a proper password hash. This file only reads and
// ends sessions.

// ─── Get Current User from Session Token ────────────────────────
export const getCurrentUser = query({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    if (!args.token) return null;

    const session = await ctx.db
      .query("sessions")
      .withIndex("by_token", (q) => q.eq("token", args.token))
      .unique();

    if (!session || Date.now() > session.expiresAt) {
      return null;
    }

    const employee = await ctx.db.get(session.employeeId);
    if (!employee || !employee.isActive) {
      return null;
    }

    const cred = await ctx.db
      .query("credentials")
      .withIndex("by_employeeId", (q) => q.eq("employeeId", employee._id))
      .unique();

    return {
      _id: employee._id,
      name: employee.name,
      email: employee.email,
      department: employee.department,
      employeeId: employee.employeeId,
      role: employee.role,
      mustChangePassword: !!cred?.mustChange,
    };
  },
});

// ─── Logout ─────────────────────────────────────────────────────
export const logout = mutation({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    const session = await ctx.db
      .query("sessions")
      .withIndex("by_token", (q) => q.eq("token", args.token))
      .unique();

    if (session) {
      await ctx.db.delete(session._id);
    }
    return { success: true };
  },
});
