// Invitations. A Super Admin invites a person: we record it and email them a
// link to the app. There is nothing secret in the email; signing in still needs
// the Employee ID, the email and a code sent to that email.
import { v, ConvexError } from "convex/values";
import { mutation } from "./_generated/server";
import { internal } from "./_generated/api";
import { getAuthenticatedUser, requireSuperAdmin } from "./employees";

export const sendInvite = mutation({
  args: { token: v.string(), targetEmployeeId: v.id("employees") },
  handler: async (ctx, args) => {
    const admin = await getAuthenticatedUser(ctx, args.token);
    requireSuperAdmin(admin);
    const target = await ctx.db.get(args.targetEmployeeId);
    if (!target) throw new ConvexError("EMPLOYEE_NOT_FOUND");
    if (!target.isActive) throw new ConvexError("That account is deactivated. Reactivate it first.");

    const old = await ctx.db
      .query("invites")
      .withIndex("by_employeeId", (q) => q.eq("employeeId", target._id))
      .collect();
    for (const i of old) await ctx.db.delete(i._id);
    await ctx.db.insert("invites", { employeeId: target._id, sentAt: Date.now() });

    await ctx.scheduler.runAfter(0, internal.email.deliverInvite, { employeeDocId: target._id });
    return { success: true as const };
  },
});
