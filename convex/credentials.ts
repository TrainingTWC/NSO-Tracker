// Internal-only database steps for password login and invites. Nothing here is
// reachable from a browser; passwordAuth.ts (Node) calls these after hashing.
import { v } from "convex/values";
import { internalMutation, internalQuery } from "./_generated/server";
import type { QueryCtx, MutationCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";

export const MAX_FAILED = 5;
export const LOCK_MS = 15 * 60 * 1000;
const SESSION_MS = 24 * 60 * 60 * 1000;

async function credFor(ctx: QueryCtx, employeeId: Id<"employees">) {
  return await ctx.db
    .query("credentials")
    .withIndex("by_employeeId", (q) => q.eq("employeeId", employeeId))
    .unique();
}

const sessionEmployee = (e: {
  _id: Id<"employees">;
  name: string;
  email: string;
  department: string;
  employeeId: string;
  role?: string;
}) => ({
  _id: e._id,
  name: e.name,
  email: e.email,
  department: e.department,
  employeeId: e.employeeId,
  role: e.role,
});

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
    if (!cred) return null; // not activated yet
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

async function startSession(ctx: MutationCtx, employeeDocId: Id<"employees">) {
  // One active session per employee
  const old = await ctx.db
    .query("sessions")
    .withIndex("by_employeeId", (q) => q.eq("employeeId", employeeDocId))
    .collect();
  for (const s of old) await ctx.db.delete(s._id);

  const token = crypto.randomUUID() + "-" + crypto.randomUUID();
  await ctx.db.insert("sessions", {
    employeeId: employeeDocId,
    token,
    expiresAt: Date.now() + SESSION_MS,
  });
  return token;
}

export const completeLogin = internalMutation({
  args: { employeeDocId: v.id("employees") },
  handler: async (ctx, args) => {
    const employee = await ctx.db.get(args.employeeDocId);
    const cred = await credFor(ctx, args.employeeDocId);
    if (!employee || !employee.isActive || !cred) return null;
    await ctx.db.patch(cred._id, { failedCount: 0, lockedUntil: undefined });
    const token = await startSession(ctx, employee._id);
    return { token, employee: sessionEmployee(employee) };
  },
});

// Invite link check: the secret must match, it must be unused and unexpired,
// and the person must give the Employee ID and email it was issued for.
export const findInvite = internalQuery({
  args: { tokenHash: v.string(), email: v.string(), employeeId: v.string() },
  handler: async (ctx, args) => {
    const invite = await ctx.db
      .query("invites")
      .withIndex("by_tokenHash", (q) => q.eq("tokenHash", args.tokenHash))
      .unique();
    if (!invite || Date.now() > invite.expiresAt) return null;
    const employee = await ctx.db.get(invite.employeeId);
    if (!employee || !employee.isActive) return null;
    if (employee.email !== args.email) return null;
    if (employee.employeeId.trim().toLowerCase() !== args.employeeId) return null;
    return { inviteId: invite._id, employeeDocId: employee._id };
  },
});

// Uses up the invite, saves the chosen password and signs the person in.
export const consumeInvite = internalMutation({
  args: { inviteId: v.id("invites"), employeeDocId: v.id("employees"), hash: v.string() },
  handler: async (ctx, args) => {
    const invite = await ctx.db.get(args.inviteId);
    const employee = await ctx.db.get(args.employeeDocId);
    if (!invite || Date.now() > invite.expiresAt || !employee || !employee.isActive) return null;
    await ctx.db.delete(invite._id); // single use

    const cred = await credFor(ctx, employee._id);
    const fields = { hash: args.hash, failedCount: 0, lockedUntil: undefined, updatedAt: Date.now() };
    if (cred) await ctx.db.patch(cred._id, fields);
    else await ctx.db.insert("credentials", { employeeId: employee._id, ...fields });

    const token = await startSession(ctx, employee._id);
    return { token, employee: sessionEmployee(employee) };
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

// Own password change: stores the new hash, signs out every other device.
export const applyPassword = internalMutation({
  args: { employeeDocId: v.id("employees"), hash: v.string(), keepToken: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const cred = await credFor(ctx, args.employeeDocId);
    if (!cred) return;
    await ctx.db.patch(cred._id, {
      hash: args.hash,
      failedCount: 0,
      lockedUntil: undefined,
      updatedAt: Date.now(),
    });
    const sessions = await ctx.db
      .query("sessions")
      .withIndex("by_employeeId", (q) => q.eq("employeeId", args.employeeDocId))
      .collect();
    for (const s of sessions) {
      if (s.token !== args.keepToken) await ctx.db.delete(s._id);
    }
  },
});
