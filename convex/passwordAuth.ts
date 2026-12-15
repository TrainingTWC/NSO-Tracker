"use node";
// Employee ID + email + password login. Runs on Node for scrypt (a slow,
// memory-hard password hash). Only people a Super Admin has invited have a
// password, so nobody else can sign in.
import { v } from "convex/values";
import { action } from "./_generated/server";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";

const N = 65536; // scrypt cost (64 MB)
const R = 8;
const P = 1;
const KEYLEN = 32;
const MAXMEM = 160 * 1024 * 1024;
export const MIN_PASSWORD = 10;
const MAX_PASSWORD = 128;

function derive(password: string, salt: Buffer, n: number, r: number, p: number): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scrypt(password.normalize("NFKC"), salt, KEYLEN, { N: n, r, p, maxmem: MAXMEM }, (err, key) =>
      err ? reject(err) : resolve(key)
    )
  );
}

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await derive(password, salt, N, R, P);
  return `scrypt$${N}$${R}$${P}$${salt.toString("hex")}$${key.toString("hex")}`;
}

async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [alg, n, r, p, saltHex, keyHex] = stored.split("$");
  if (alg !== "scrypt" || !saltHex || !keyHex) return false;
  const expected = Buffer.from(keyHex, "hex");
  const key = await derive(password, Buffer.from(saltHex, "hex"), +n, +r, +p);
  return key.length === expected.length && timingSafeEqual(key, expected);
}

// A throwaway hash so unknown / uninvited / locked logins cost the same time
// as real ones.
let dummyHash: Promise<string> | undefined;
const dummy = () => (dummyHash ??= hashPassword("not-a-real-password"));

type Failure = { success: false; error: string };
type SessionInfo = {
  token: string;
  employee: {
    _id: Id<"employees">;
    name: string;
    email: string;
    department: string;
    employeeId: string;
    role?: string;
  };
};

const LOGIN_FAILED: Failure = {
  success: false,
  error: "Invalid credentials, or the account is locked. Check your details or try again in 15 minutes.",
};

export function checkNewPassword(pw: string, ...banned: string[]): string | null {
  if (pw.length < MIN_PASSWORD) return `Password must be at least ${MIN_PASSWORD} characters.`;
  if (pw.length > MAX_PASSWORD) return `Password must be at most ${MAX_PASSWORD} characters.`;
  if (!pw.trim()) return "Password can't be blank.";
  const low = pw.toLowerCase();
  if (banned.some((b) => b && low === b.toLowerCase()))
    return "Password can't be your email or employee ID.";
  return null;
}

// ─── Login ──────────────────────────────────────────────────────
export const login = action({
  args: { employeeId: v.string(), email: v.string(), password: v.string() },
  handler: async (ctx, args): Promise<Failure | ({ success: true } & SessionInfo)> => {
    const email = args.email.toLowerCase().trim();
    const employeeId = args.employeeId.trim().toLowerCase();
    if (!email || !employeeId || args.password.length > MAX_PASSWORD || email.length > 254) {
      await verifyPassword("x", await dummy());
      return LOGIN_FAILED;
    }

    const target: { employeeDocId: Id<"employees">; hash: string; locked: boolean } | null =
      await ctx.runQuery(internal.credentials.getLoginTarget, { email, employeeId });
    if (!target || target.locked) {
      await verifyPassword(args.password, await dummy());
      return LOGIN_FAILED;
    }

    const ok = await verifyPassword(args.password, target.hash);
    if (!ok) {
      await ctx.runMutation(internal.credentials.recordFailure, { employeeDocId: target.employeeDocId });
      return LOGIN_FAILED;
    }

    const session: SessionInfo | null = await ctx.runMutation(internal.credentials.completeLogin, {
      employeeDocId: target.employeeDocId,
    });
    if (!session) return LOGIN_FAILED;
    return { success: true, ...session };
  },
});

// ─── Change your own password ───────────────────────────────────
export const changePassword = action({
  args: { token: v.string(), currentPassword: v.string(), newPassword: v.string() },
  handler: async (ctx, args): Promise<Failure | { success: true }> => {
    const me = await ctx.runQuery(internal.credentials.sessionCredential, { token: args.token });
    if (!me) return { success: false, error: "Your session has expired. Please sign in again." };
    if (me.locked) return { success: false, error: "Too many wrong attempts. Try again in 15 minutes." };

    if (!(await verifyPassword(args.currentPassword, me.hash))) {
      await ctx.runMutation(internal.credentials.recordFailure, { employeeDocId: me.employeeDocId });
      return { success: false, error: "Current password is incorrect." };
    }
    const problem = checkNewPassword(args.newPassword, me.email, me.employeeId);
    if (problem) return { success: false, error: problem };
    if (args.newPassword === args.currentPassword)
      return { success: false, error: "Choose a password different from the current one." };

    await ctx.runMutation(internal.credentials.applyPassword, {
      employeeDocId: me.employeeDocId,
      hash: await hashPassword(args.newPassword),
      keepToken: args.token, // other devices are signed out
    });
    return { success: true };
  },
});

// ─── Activate from an invite link ───────────────────────────────
// The person opens their personal link, gives the Employee ID and email it was
// issued for, chooses a password, and is signed in. The link works once.
const INVITE_FAILED: Failure = {
  success: false,
  error: "This invite link is invalid, expired or already used, or the details don't match. Ask your administrator for a new one.",
};

export const activate = action({
  args: { inviteToken: v.string(), employeeId: v.string(), email: v.string(), password: v.string() },
  handler: async (ctx, args): Promise<Failure | ({ success: true } & SessionInfo)> => {
    const email = args.email.toLowerCase().trim();
    const employeeId = args.employeeId.trim().toLowerCase();
    const problem = checkNewPassword(args.password, email, employeeId);
    if (problem) return { success: false, error: problem };

    const bad = !email || !employeeId || email.length > 254 || args.inviteToken.length > 200;
    const found: { inviteId: Id<"invites">; employeeDocId: Id<"employees"> } | null = bad
      ? null
      : await ctx.runQuery(internal.credentials.findInvite, {
          tokenHash: createHash("sha256").update(args.inviteToken).digest("hex"),
          email,
          employeeId,
        });
    if (!found) {
      await verifyPassword(args.password, await dummy()); // same cost as a real attempt
      return INVITE_FAILED;
    }

    const session: SessionInfo | null = await ctx.runMutation(internal.credentials.consumeInvite, {
      inviteId: found.inviteId,
      employeeDocId: found.employeeDocId,
      hash: await hashPassword(args.password),
    });
    if (!session) return INVITE_FAILED;
    return { success: true, ...session };
  },
});
