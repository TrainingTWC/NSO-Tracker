// Emailed sign-in codes. Login = Employee ID + work email, then a 6-digit code
// sent to that email. Only an active employee whose ID and email both match can
// get a code. Every answer is the same whether or not the account exists.
import { v } from "convex/values";
import { internalMutation, internalQuery, mutation } from "./_generated/server";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx } from "./_generated/server";
import { normCode, normEmail, normId, safeEqual, sha256Hex } from "./codeUtil";

export const CODE_TTL_MS = 10 * 60 * 1000;
export const MAX_ATTEMPTS = 5; // wrong guesses before a code is burned
export const RESEND_GAP_MS = 60 * 1000;
export const MAX_PER_HOUR = 5; // codes per person per hour
const WINDOW_MS = 60 * 60 * 1000;
const SESSION_MS = 24 * 60 * 60 * 1000;

const GENERIC_FAIL = {
  success: false as const,
  error: "That code didn't work. Check your details and the code, or ask for a new one.",
};

async function findActiveEmployee(
  ctx: { db: MutationCtx["db"] },
  email: string,
  employeeId: string
): Promise<Doc<"employees"> | null> {
  const emp = await ctx.db
    .query("employees")
    .withIndex("by_email", (q) => q.eq("email", normEmail(email)))
    .unique();
  if (!emp || !emp.isActive) return null;
  if (normId(emp.employeeId) !== normId(employeeId)) return null;
  return emp;
}

// Step 1. Always answers { success: true }. If the details match an active
// employee and the limits allow, an email with a fresh code is queued.
export const requestCode = mutation({
  args: { employeeId: v.string(), email: v.string() },
  handler: async (ctx, args) => {
    const emp = await findActiveEmployee(ctx, args.email, args.employeeId);
    if (!emp) return { success: true as const };

    const now = Date.now();
    const row = await ctx.db
      .query("login_codes")
      .withIndex("by_employeeId", (q) => q.eq("employeeId", emp._id))
      .unique();

    let windowStart = row?.windowStart ?? now;
    let sentInWindow = row?.sentInWindow ?? 0;
    if (now - windowStart > WINDOW_MS) {
      windowStart = now;
      sentInWindow = 0;
    }
    if (row && now - row.lastSentAt < RESEND_GAP_MS) return { success: true as const };
    if (sentInWindow >= MAX_PER_HOUR) return { success: true as const };

    const counters = { windowStart, sentInWindow: sentInWindow + 1, lastSentAt: now };
    if (row) await ctx.db.patch(row._id, counters);
    else
      await ctx.db.insert("login_codes", {
        employeeId: emp._id,
        attempts: 0,
        expiresAt: 0,
        ...counters,
      });

    await ctx.scheduler.runAfter(0, internal.email.deliverLoginCode, { employeeDocId: emp._id });
    return { success: true as const };
  },
});

// Called by the email action: saves only a salted hash of the new code.
export const storeCode = internalMutation({
  args: { employeeDocId: v.id("employees"), codeHash: v.string(), salt: v.string() },
  handler: async (ctx, args) => {
    const row = await ctx.db
      .query("login_codes")
      .withIndex("by_employeeId", (q) => q.eq("employeeId", args.employeeDocId))
      .unique();
    if (!row) return;
    await ctx.db.patch(row._id, {
      codeHash: args.codeHash,
      salt: args.salt,
      attempts: 0,
      expiresAt: Date.now() + CODE_TTL_MS,
    });
  },
});

export const employeeBasics = internalQuery({
  args: { employeeDocId: v.id("employees") },
  handler: async (ctx, args) => {
    const e = await ctx.db.get(args.employeeDocId);
    if (!e || !e.isActive) return null;
    return { name: e.name, email: e.email };
  },
});

async function startSession(ctx: MutationCtx, employeeDocId: Id<"employees">) {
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

// Step 2. Returns a failure object (never throws) so a wrong guess is still
// counted. Five wrong guesses burn the code; a code works once.
export const verifyCode = mutation({
  args: { employeeId: v.string(), email: v.string(), code: v.string() },
  handler: async (ctx, args) => {
    const emp = await findActiveEmployee(ctx, args.email, args.employeeId);
    if (!emp) return GENERIC_FAIL;
    const row = await ctx.db
      .query("login_codes")
      .withIndex("by_employeeId", (q) => q.eq("employeeId", emp._id))
      .unique();
    if (!row || !row.codeHash || !row.salt || Date.now() > row.expiresAt) return GENERIC_FAIL;

    const code = normCode(args.code);
    const ok = code.length === 6 && safeEqual(await sha256Hex(row.salt + code), row.codeHash);
    if (!ok) {
      const attempts = row.attempts + 1;
      if (attempts >= MAX_ATTEMPTS) {
        await ctx.db.patch(row._id, { attempts: 0, codeHash: undefined, salt: undefined, expiresAt: 0 });
      } else {
        await ctx.db.patch(row._id, { attempts });
      }
      return GENERIC_FAIL;
    }

    // Single use
    await ctx.db.patch(row._id, { attempts: 0, codeHash: undefined, salt: undefined, expiresAt: 0 });
    await ctx.db.patch(emp._id, { lastLoginAt: Date.now() });
    const token = await startSession(ctx, emp._id);
    return {
      success: true as const,
      token,
      employee: {
        _id: emp._id,
        name: emp.name,
        email: emp.email,
        department: emp.department,
        employeeId: emp.employeeId,
        role: emp.role,
      },
    };
  },
});
