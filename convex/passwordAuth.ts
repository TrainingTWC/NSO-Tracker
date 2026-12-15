"use node";
// Employee ID + email + password login. Runs on Node for scrypt (a slow,
// memory-hard password hash). Only people a Super Admin has invited have a
// password, so nobody else can sign in.
import { v } from "convex/values";
import { action, internalAction } from "./_generated/server";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { randomBytes, randomInt, scrypt, timingSafeEqual } from "node:crypto";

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
  mustChangePassword: boolean;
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

// Unambiguous characters only (no 0/O, 1/l/I) so it can be read out or typed.
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
function tempPassword(): string {
  let out = "";
  for (let i = 0; i < 14; i++) out += ALPHABET[randomInt(ALPHABET.length)];
  return out;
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
      mustChange: false,
      keepToken: args.token, // other devices are signed out
    });
    return { success: true };
  },
});

// ─── Invite / reset (Super Admin) ───────────────────────────────
// Returns a one-time temporary password for the admin to pass on. The person
// must replace it at first sign-in, and is signed out everywhere until then.
export const adminSetPassword = action({
  args: { token: v.string(), targetEmployeeId: v.id("employees") },
  handler: async (ctx, args): Promise<Failure | { success: true; tempPassword: string }> => {
    const check: { ok: true; employeeDocId: Id<"employees"> } | { ok: false; error: string } =
      await ctx.runQuery(internal.credentials.checkAdminTarget, {
      token: args.token,
      targetEmployeeId: args.targetEmployeeId,
    });
    if (!check.ok) return { success: false, error: check.error };

    const temp = tempPassword();
    await ctx.runMutation(internal.credentials.applyPassword, {
      employeeDocId: check.employeeDocId,
      hash: await hashPassword(temp),
      mustChange: true,
    });
    return { success: true, tempPassword: temp };
  },
});

// ─── First admin on a new database (run from a trusted terminal) ─
//   npx convex run passwordAuth:issueTempPasswordCli '{"email":"you@thirdwavecoffee.in"}'
export const issueTempPasswordCli = internalAction({
  args: { email: v.string() },
  handler: async (ctx, args): Promise<{ tempPassword: string }> => {
    const id: Id<"employees"> | null = await ctx.runQuery(internal.credentials.getEmployeeByEmail, {
      email: args.email.toLowerCase().trim(),
    });
    if (!id) throw new Error("No employee with that email. Run employees:seedDemoEmployee first.");
    const temp = tempPassword();
    await ctx.runMutation(internal.credentials.applyPassword, {
      employeeDocId: id,
      hash: await hashPassword(temp),
      mustChange: true,
    });
    return { tempPassword: temp };
  },
});
