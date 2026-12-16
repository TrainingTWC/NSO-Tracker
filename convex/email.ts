// Sends the sign-in code and invite emails through Resend (HTTPS API).
// Needs these in the Convex dashboard (Settings > Environment variables):
//   RESEND_API_KEY   (secret; set it there, never in code)
//   APP_URL          e.g. https://nsotracker.prismintelligence.in
//   EMAIL_FROM       e.g. NSO Tracker <nsotracker@prismintelligence.in>
import { v } from "convex/values";
import { internalAction } from "./_generated/server";
import { internal } from "./_generated/api";
import { newCode, randomHex, sha256Hex } from "./codeUtil";

const DEFAULT_FROM = "NSO Tracker <nsotracker@prismintelligence.in>";
const DEFAULT_APP_URL = "https://nsotracker.prismintelligence.in";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

async function send(to: string, subject: string, html: string, text: string): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    // Never log message content: it can hold a sign-in code.
    console.error("RESEND_API_KEY is not set; email not sent.");
    return false;
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: process.env.EMAIL_FROM || DEFAULT_FROM, to: [to], subject, html, text }),
    });
    if (!res.ok) {
      console.error(`Email provider returned HTTP ${res.status}.`);
      return false;
    }
    return true;
  } catch {
    console.error("Email provider could not be reached.");
    return false;
  }
}

const shell = (inner: string) =>
  `<div style="font-family:Inter,Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#1A1512">${inner}<p style="color:#8a7f76;font-size:12px;margin-top:28px">NSO Tracker · Third Wave Coffee, internal</p></div>`;

export const deliverLoginCode = internalAction({
  args: { employeeDocId: v.id("employees") },
  handler: async (ctx, args): Promise<null> => {
    const who: { name: string; email: string } | null = await ctx.runQuery(
      internal.loginCodes.employeeBasics,
      { employeeDocId: args.employeeDocId }
    );
    if (!who) return null;
    const code = newCode();
    const salt = randomHex(16);
    await ctx.runMutation(internal.loginCodes.storeCode, {
      employeeDocId: args.employeeDocId,
      codeHash: await sha256Hex(salt + code),
      salt,
    });
    const html = shell(
      `<p>Hi ${esc(who.name)},</p><p>Your NSO Tracker sign-in code is:</p>` +
        `<p style="font-size:32px;letter-spacing:8px;font-weight:700;font-family:monospace;margin:16px 0">${code}</p>` +
        `<p>It works once and expires in 10 minutes. If you didn't try to sign in, ignore this email.</p>`
    );
    await send(
      who.email,
      "Your NSO Tracker sign-in code",
      html,
      `Your NSO Tracker sign-in code is ${code}. It works once and expires in 10 minutes. If you didn't try to sign in, ignore this email.`
    );
    return null;
  },
});

export const deliverInvite = internalAction({
  args: { employeeDocId: v.id("employees") },
  handler: async (ctx, args): Promise<null> => {
    const who: { name: string; email: string } | null = await ctx.runQuery(
      internal.loginCodes.employeeBasics,
      { employeeDocId: args.employeeDocId }
    );
    if (!who) return null;
    const url = (process.env.APP_URL || DEFAULT_APP_URL).replace(/\/+$/, "") + "/";
    const html = shell(
      `<p>Hi ${esc(who.name)},</p><p>You've been invited to <b>NSO Tracker</b>, the new store opening tracker.</p>` +
        `<p><a href="${esc(url)}" style="display:inline-block;background:#1A1512;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600">Open NSO Tracker</a></p>` +
        `<p>To sign in, enter your Employee ID and this email address. We'll email you a 6-digit code each time. There's no password to remember.</p>` +
        `<p style="color:#8a7f76;font-size:13px">Or open: ${esc(url)}</p>`
    );
    await send(
      who.email,
      "You're invited to NSO Tracker",
      html,
      `You've been invited to NSO Tracker. Open ${url}, enter your Employee ID and this email address, and we'll email you a 6-digit code. There's no password.`
    );
    return null;
  },
});
