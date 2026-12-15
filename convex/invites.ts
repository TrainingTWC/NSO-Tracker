// Invite links. A Super Admin invites someone; the app shows a personal,
// one-time link. The person opens it, gives their Employee ID and email, picks
// a password, and is signed in. Only a hash of the secret is stored.
import { v, ConvexError } from "convex/values";
import { internalMutation, mutation } from "./_generated/server";
import type { MutationCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { getAuthenticatedUser, requireSuperAdmin } from "./employees";

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

async function sha256Hex(input: string): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return Array.from(new Uint8Array(d))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function newSecret(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

// Replaces any earlier access for this person: old password, sessions and
// invites are removed, so a reset also signs them out everywhere.
async function issueInvite(ctx: MutationCtx, employeeDocId: Id<"employees">) {
  const creds = await ctx.db
    .query("credentials")
    .withIndex("by_employeeId", (q) => q.eq("employeeId", employeeDocId))
    .collect();
  for (const c of creds) await ctx.db.delete(c._id);
  const sessions = await ctx.db
    .query("sessions")
    .withIndex("by_employeeId", (q) => q.eq("employeeId", employeeDocId))
    .collect();
  for (const s of sessions) await ctx.db.delete(s._id);
  const old = await ctx.db
    .query("invites")
    .withIndex("by_employeeId", (q) => q.eq("employeeId", employeeDocId))
    .collect();
  for (const i of old) await ctx.db.delete(i._id);

  const secret = newSecret();
  const now = Date.now();
  await ctx.db.insert("invites", {
    employeeId: employeeDocId,
    tokenHash: await sha256Hex(secret),
    expiresAt: now + INVITE_TTL_MS,
    createdAt: now,
  });
  return { inviteToken: secret, expiresAt: now + INVITE_TTL_MS };
}

// Super Admin only, and not for yourself (use "change password" for that).
export const createInvite = mutation({
  args: { token: v.string(), targetEmployeeId: v.id("employees") },
  handler: async (ctx, args) => {
    const admin = await getAuthenticatedUser(ctx, args.token);
    requireSuperAdmin(admin);
    const target = await ctx.db.get(args.targetEmployeeId);
    if (!target) throw new ConvexError("EMPLOYEE_NOT_FOUND");
    if (target._id === admin._id)
      throw new ConvexError("Use Change Password for your own account.");
    if (!target.isActive)
      throw new ConvexError("That account is deactivated. Reactivate it first.");
    return await issueInvite(ctx, target._id);
  },
});

// First admin on a new database, from a trusted terminal:
//   npx convex run invites:issueInviteCli '{"email":"you@thirdwavecoffee.in"}'
// Open  <app url>/#/activate?token=<inviteToken>  to set a password.
export const issueInviteCli = internalMutation({
  args: { email: v.string() },
  handler: async (ctx, args) => {
    const employee = await ctx.db
      .query("employees")
      .withIndex("by_email", (q) => q.eq("email", args.email.toLowerCase().trim()))
      .unique();
    if (!employee) throw new Error("No employee with that email. Run employees:seedDemoEmployee first.");
    return await issueInvite(ctx, employee._id);
  },
});
