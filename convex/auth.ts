import { mutation, query, internalAction } from "./_generated/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { Resend } from "resend";
import { safeEqual, secureSixDigitCode, sha256Hex } from "./security";
const OTP_TTL_MS = 5 * 60 * 1000;
const OTP_MAX_ATTEMPTS = 5; // wrong guesses allowed per issued code
const OTP_RESEND_COOLDOWN_MS = 60 * 1000; // min gap between emails
const OTP_MAX_REQUESTS_PER_HOUR = 5; // per employee email
const HOUR_MS = 60 * 60 * 1000;

// ─── Request OTP ────────────────────────────────────────────────
// Always answers { success: true }, whether or not the email belongs to an
// active employee and whether or not a code was actually sent, so the
// response can't be used to discover who works here.
export const requestOtp = mutation({
  args: { email: v.string() },
  handler: async (ctx, args) => {
    const email = args.email.toLowerCase().trim();
    if (!email || email.length > 254) return { success: true };

    const employee = await ctx.db
      .query("employees")
      .withIndex("by_email", (q) => q.eq("email", email))
      .unique();
    if (!employee || !employee.isActive) return { success: true };

    const now = Date.now();

    // Cooldown: ignore a new request if a code was issued a moment ago
    const existing = await ctx.db
      .query("login_otps")
      .withIndex("by_email", (q) => q.eq("email", email))
      .collect();
    if (existing.some((o) => o.createdAt && now - o.createdAt < OTP_RESEND_COOLDOWN_MS)) {
      return { success: true };
    }

    // Hourly cap per email
    const throttle = await ctx.db
      .query("login_throttle")
      .withIndex("by_email", (q) => q.eq("email", email))
      .unique();
    if (throttle && now - throttle.windowStart < HOUR_MS) {
      if (throttle.count >= OTP_MAX_REQUESTS_PER_HOUR) return { success: true };
      await ctx.db.patch(throttle._id, { count: throttle.count + 1 });
    } else if (throttle) {
      await ctx.db.patch(throttle._id, { windowStart: now, count: 1 });
    } else {
      await ctx.db.insert("login_throttle", { email, windowStart: now, count: 1 });
    }

    const code = secureSixDigitCode();
    for (const otp of existing) {
      await ctx.db.delete(otp._id);
    }

    // Only a hash of the code is stored; the plain code goes to the email only.
    await ctx.db.insert("login_otps", {
      email,
      code: await sha256Hex(`${email}:${code}`),
      expiresAt: now + OTP_TTL_MS,
      createdAt: now,
      attempts: 0,
    });

    await ctx.scheduler.runAfter(0, internal.auth.sendOtpEmail, { email, code });

    return { success: true };
  },
});

// ─── Verify OTP & Create Session ────────────────────────────────
// Failures are returned (not thrown) so the attempt counter is saved —
// a thrown error would roll the counter back. Every failure looks the same.
const LOGIN_FAILED = { success: false as const, error: "INVALID_OR_EXPIRED_CODE" };

export const verifyOtp = mutation({
  args: { email: v.string(), code: v.string() },
  handler: async (ctx, args) => {
    const email = args.email.toLowerCase().trim();

    const otpRecord = await ctx.db
      .query("login_otps")
      .withIndex("by_email", (q) => q.eq("email", email))
      .first();
    if (!otpRecord) return LOGIN_FAILED;

    const attempts = otpRecord.attempts ?? 0;
    if (Date.now() > otpRecord.expiresAt || attempts >= OTP_MAX_ATTEMPTS) {
      await ctx.db.delete(otpRecord._id);
      return LOGIN_FAILED;
    }

    const supplied = await sha256Hex(`${email}:${args.code.trim()}`);
    if (!(await safeEqual(supplied, otpRecord.code))) {
      if (attempts + 1 >= OTP_MAX_ATTEMPTS) {
        await ctx.db.delete(otpRecord._id); // out of guesses: code is dead
      } else {
        await ctx.db.patch(otpRecord._id, { attempts: attempts + 1 });
      }
      return LOGIN_FAILED;
    }

    // OTP valid — single use
    await ctx.db.delete(otpRecord._id);

    const employee = await ctx.db
      .query("employees")
      .withIndex("by_email", (q) => q.eq("email", email))
      .unique();
    if (!employee || !employee.isActive) return LOGIN_FAILED;

    const token = crypto.randomUUID() + "-" + crypto.randomUUID();
    const expiresAt = Date.now() + 24 * 60 * 60 * 1000; // 24 hours

    // One active session per employee
    const oldSessions = await ctx.db
      .query("sessions")
      .withIndex("by_employeeId", (q) => q.eq("employeeId", employee._id))
      .collect();
    for (const s of oldSessions) {
      await ctx.db.delete(s._id);
    }

    await ctx.db.insert("sessions", {
      employeeId: employee._id,
      token,
      expiresAt,
    });

    return {
      success: true as const,
      token,
      employee: {
        _id: employee._id,
        name: employee.name,
        email: employee.email,
        department: employee.department,
        employeeId: employee.employeeId,
      },
    };
  },
});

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

    return {
      _id: employee._id,
      name: employee.name,
      email: employee.email,
      department: employee.department,
      employeeId: employee.employeeId,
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

// ─── Send OTP Email via Resend ──────────────────────────────────
export const sendOtpEmail = internalAction({
  args: { email: v.string(), code: v.string() },
  handler: async (_ctx, args) => {
    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
      console.warn("RESEND_API_KEY is not set. Email will not be sent.");
      return;
    }

    const resend = new Resend(apiKey);
    const { error } = await resend.emails.send({
      from: "NSO Tracker <onboarding@resend.dev>",
      to: args.email,
      subject: "Your NSO Tracker Verification Code",
      html: `
        <div style="font-family: sans-serif; padding: 20px; color: #333;">
          <h2 style="color: #6366F1;">NSO Tracker Login</h2>
          <p>Your verification code is: <strong style="font-size: 24px; letter-spacing: 4px;">${args.code}</strong></p>
          <p style="color: #666; font-size: 12px;">This code will expire in 5 minutes. If you didn't request this, you can safely ignore this email.</p>
        </div>
      `,
    });

    if (error) {
      console.error("Failed to send OTP via Resend:", error);
    }
  },
});
