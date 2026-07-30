import { mutation, query, internalAction } from "./_generated/server";
import { v, ConvexError } from "convex/values";
import { internal } from "./_generated/api";
import { Resend } from "resend";
// ─── Request OTP ────────────────────────────────────────────────
export const requestOtp = mutation({
  args: { email: v.string() },
  handler: async (ctx, args) => {
    const email = args.email.toLowerCase().trim();

    // Validate employee exists and is active
    const employee = await ctx.db
      .query("employees")
      .withIndex("by_email", (q) => q.eq("email", email))
      .unique();

    if (!employee || !employee.isActive) {
      throw new ConvexError("ACCESS_DENIED: Employee not found or inactive.");
    }

    // Generate 6-digit OTP
    const code = String(Math.floor(100000 + Math.random() * 900000));
    const expiresAt = Date.now() + 5 * 60 * 1000; // 5 minutes

    // Remove any existing OTPs for this email
    const existing = await ctx.db
      .query("login_otps")
      .withIndex("by_email", (q) => q.eq("email", email))
      .collect();
    for (const otp of existing) {
      await ctx.db.delete(otp._id);
    }

    // Store new OTP
    await ctx.db.insert("login_otps", { email, code, expiresAt });

    // Log to console for debugging
    console.log(`[DEV OTP] Code for ${email}: ${code}`);
    
    // Schedule the Resend action in the background
    await ctx.scheduler.runAfter(0, internal.auth.sendOtpEmail, { email, code });

    return { success: true };
  },
});

// ─── Verify OTP & Create Session ────────────────────────────────
export const verifyOtp = mutation({
  args: { email: v.string(), code: v.string() },
  handler: async (ctx, args) => {
    const email = args.email.toLowerCase().trim();

    const otpRecord = await ctx.db
      .query("login_otps")
      .withIndex("by_email", (q) => q.eq("email", email))
      .unique();

    if (!otpRecord) {
      throw new ConvexError("OTP_NOT_FOUND: No OTP issued for this email.");
    }

    if (Date.now() > otpRecord.expiresAt) {
      await ctx.db.delete(otpRecord._id);
      throw new ConvexError("OTP_EXPIRED: Please request a new code.");
    }

    if (otpRecord.code !== args.code) {
      throw new ConvexError("OTP_INVALID: Incorrect code.");
    }

    // OTP valid — clean up
    await ctx.db.delete(otpRecord._id);

    // Find employee
    const employee = await ctx.db
      .query("employees")
      .withIndex("by_email", (q) => q.eq("email", email))
      .unique();

    if (!employee || !employee.isActive) {
      throw new ConvexError("ACCESS_DENIED");
    }

    // Generate session token
    const token =
      crypto.randomUUID() + "-" + crypto.randomUUID();
    const expiresAt = Date.now() + 24 * 60 * 60 * 1000; // 24 hours

    // Remove old sessions for this employee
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
