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

// ─── Look: the app's "Roastery Board" design. Email clients ignore most CSS, so
// this is table-based with inline styles; web fonts fall back to system ones.
const C = {
  bg: "#F2F1EC",
  card: "#FFFFFF",
  sunken: "#EAE7E0",
  ink: "#1D1814",
  ink2: "#463E37",
  muted: "#6A6058",
  line: "#E2DED6",
  espresso: "#1A1512",
  amber: "#E8A25C",
  accent: "#9C4F14",
};
const SANS = 'Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",Helvetica,Arial,sans-serif';
const DISPLAY = '"Bricolage Grotesque",Inter,-apple-system,"Segoe UI",Helvetica,Arial,sans-serif';
const MONO = '"JetBrains Mono",ui-monospace,Menlo,Consolas,monospace';

function layout(preheader: string, heading: string, inner: string): string {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(heading)}</title></head>
<body style="margin:0;padding:0;background:${C.bg};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${C.bg};">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.bg};"><tr><td align="center" style="padding:32px 16px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px;">
    <tr><td style="background:${C.espresso};border-radius:12px 12px 0 0;padding:20px 28px;">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
        <td width="36" height="36" align="center" valign="middle" style="width:36px;height:36px;background:${C.amber};border-radius:9px;color:${C.espresso};font-family:${DISPLAY};font-weight:800;font-size:17px;line-height:36px;">N</td>
        <td style="padding-left:12px;">
          <div style="font-family:${DISPLAY};font-weight:700;font-size:17px;line-height:20px;color:#FFFFFF;">NSO Tracker</div>
          <div style="font-family:${SANS};font-size:11px;line-height:16px;letter-spacing:.08em;text-transform:uppercase;color:#9C8F84;">Third Wave Coffee &middot; internal</div>
        </td>
      </tr></table>
    </td></tr>
    <tr><td style="background:${C.card};border:1px solid ${C.line};border-top:0;border-radius:0 0 12px 12px;padding:32px 28px;font-family:${SANS};color:${C.ink2};font-size:15px;line-height:24px;">
      <h1 style="margin:0 0 16px;font-family:${DISPLAY};font-weight:700;font-size:26px;line-height:32px;letter-spacing:-.01em;color:${C.ink};">${esc(heading)}</h1>
      ${inner}
    </td></tr>
    <tr><td style="padding:20px 8px 0;font-family:${SANS};font-size:12px;line-height:18px;color:${C.muted};text-align:center;">
      NSO Tracker &middot; Third Wave Coffee new store openings<br>This is an automated message. Please don&#39;t reply to it.
    </td></tr>
  </table>
</td></tr></table></body></html>`;
}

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
    const html = layout(
      `Your NSO Tracker sign-in code is ${code}. It expires in 10 minutes.`,
      "Your sign-in code",
      `<p style="margin:0 0 20px;">Hi ${esc(who.name)}, enter this code to sign in to NSO Tracker.</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" style="background:${C.sunken};border-radius:10px;padding:20px 12px;font-family:${MONO};font-weight:700;font-size:34px;line-height:40px;letter-spacing:.35em;color:${C.ink};">${code}</td></tr></table>
      <p style="margin:20px 0 0;">The code works once and expires in <b style="color:${C.ink};">10 minutes</b>.</p>
      <p style="margin:16px 0 0;padding-top:16px;border-top:1px solid ${C.line};font-size:13px;line-height:20px;color:${C.muted};">Didn&#39;t try to sign in? You can ignore this email. Nobody can sign in without this code.</p>`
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
    const step = (n: number, text: string) =>
      `<tr><td width="28" valign="top" style="padding:6px 0;"><div style="width:22px;height:22px;border-radius:11px;background:${C.ink};color:#FFFFFF;font-family:${SANS};font-size:12px;font-weight:600;line-height:22px;text-align:center;">${n}</div></td><td style="padding:6px 0;font-size:15px;line-height:24px;color:${C.ink2};">${text}</td></tr>`;
    const html = layout(
      "You've been invited to NSO Tracker. Sign in with your Employee ID and a code we email you.",
      "You're invited",
      `<p style="margin:0 0 20px;">Hi ${esc(who.name)}, you now have access to <b style="color:${C.ink};">NSO Tracker</b>, where Third Wave tracks every new café from first site visit to opening day.</p>
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px;"><tr><td style="background:${C.ink};border-radius:8px;"><a href="${esc(url)}" style="display:inline-block;padding:13px 24px;font-family:${SANS};font-size:15px;font-weight:600;color:#FFFFFF;text-decoration:none;">Open NSO Tracker</a></td></tr></table>
      <div style="font-family:${SANS};font-size:11px;line-height:16px;letter-spacing:.08em;text-transform:uppercase;font-weight:600;color:${C.muted};margin:0 0 6px;">How to sign in</div>
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
        ${step(1, `Enter your <b style="color:${C.ink};">Employee ID</b> and this email address.`)}
        ${step(2, "We email you a 6-digit code.")}
        ${step(3, "Enter the code. There is no password to remember.")}
      </table>
      <p style="margin:20px 0 0;padding-top:16px;border-top:1px solid ${C.line};font-size:13px;line-height:20px;color:${C.muted};">Button not working? Copy this link into your browser:<br><span style="font-family:${MONO};color:${C.accent};word-break:break-all;">${esc(url)}</span></p>`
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
