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

// ─── Look: the app's "Roastery Board" espresso + amber. The email is dark on
// purpose: dark backgrounds survive Gmail/Outlook dark-mode inversion, so it
// looks the same in every inbox. Email clients ignore most CSS, so it is
// table-based with inline styles. Font stacks use SINGLE quotes because they
// sit inside style="..." attributes.
const C = {
  page: "#1A1512", // espresso
  card: "#26201B",
  box: "#14100D",
  line: "#3A302A",
  cream: "#F7F3EC",
  text: "#D9CFC6",
  muted: "#9C8F84",
  amber: "#E8A25C",
  onAmber: "#1A1512",
};
const SANS = "Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif";
const DISPLAY = "'Bricolage Grotesque',Inter,-apple-system,'Segoe UI',Helvetica,Arial,sans-serif";
const MONO = "'JetBrains Mono',ui-monospace,Menlo,Consolas,'Courier New',monospace";

function layout(preheader: string, heading: string, inner: string): string {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark light"><meta name="supported-color-schemes" content="dark light"><title>${esc(heading)}</title></head>
<body bgcolor="${C.page}" style="margin:0;padding:0;background:${C.page};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${C.page};">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.page}" style="background:${C.page};"><tr><td align="center" style="padding:28px 14px 36px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:540px;">
    <tr><td style="padding:4px 6px 22px;">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
        <td width="44" height="44" align="center" valign="middle" bgcolor="${C.amber}" style="width:44px;height:44px;background:${C.amber};border-radius:11px;color:${C.onAmber};font-family:${DISPLAY};font-weight:800;font-size:22px;line-height:44px;">N</td>
        <td style="padding-left:14px;">
          <div style="font-family:${DISPLAY};font-weight:800;font-size:22px;line-height:26px;color:${C.cream};">NSO Tracker</div>
          <div style="font-family:${SANS};font-size:11px;line-height:16px;letter-spacing:2px;text-transform:uppercase;color:${C.muted};">Third Wave Coffee &middot; internal</div>
        </td>
      </tr></table>
    </td></tr>
    <tr><td bgcolor="${C.card}" style="background:${C.card};border:1px solid ${C.line};border-radius:16px;padding:36px 30px 32px;font-family:${SANS};color:${C.text};font-size:16px;line-height:26px;">
      <div style="height:4px;width:56px;background:${C.amber};border-radius:2px;margin:0 0 22px;font-size:0;line-height:0;">&nbsp;</div>
      <h1 style="margin:0 0 14px;font-family:${DISPLAY};font-weight:800;font-size:34px;line-height:38px;letter-spacing:-0.5px;color:${C.cream};">${esc(heading)}</h1>
      ${inner}
    </td></tr>
    <tr><td style="padding:22px 10px 0;font-family:${SANS};font-size:12px;line-height:18px;color:${C.muted};text-align:center;">
      Third Wave Coffee &middot; New Store Operations<br>Automated message. Please don&#39;t reply.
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
      `<p style="margin:0 0 24px;font-size:16px;line-height:26px;color:${C.text};">Hi ${esc(who.name)}, enter this code to sign in.</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" bgcolor="${C.box}" style="background:${C.box};border:2px solid ${C.amber};border-radius:14px;padding:26px 8px;font-family:${MONO};font-weight:800;font-size:56px;line-height:62px;letter-spacing:6px;color:${C.amber};">${code}</td></tr></table>
      <p style="margin:24px 0 0;font-size:16px;line-height:26px;color:${C.text};">It works <b style="color:${C.cream};">once</b> and expires in <b style="color:${C.cream};">10 minutes</b>.</p>
      <p style="margin:24px 0 0;padding-top:20px;border-top:1px solid ${C.line};font-size:13px;line-height:20px;color:${C.muted};">Didn&#39;t try to sign in? Ignore this email. Nobody can sign in without this code.</p>`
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
      `<tr><td width="40" valign="top" style="padding:8px 0;"><div style="width:28px;height:28px;border-radius:14px;background:${C.amber};color:${C.onAmber};font-family:${SANS};font-size:14px;font-weight:800;line-height:28px;text-align:center;">${n}</div></td><td style="padding:8px 0;font-size:16px;line-height:26px;color:${C.text};">${text}</td></tr>`;
    const html = layout(
      "You've been invited to NSO Tracker. Sign in with your Employee ID and a code we email you.",
      "You're invited",
      `<p style="margin:0 0 26px;font-size:16px;line-height:26px;color:${C.text};">Hi ${esc(who.name)}, you now have access to <b style="color:${C.cream};">NSO Tracker</b>, where Third Wave tracks every new café from first site visit to opening day.</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 30px;"><tr><td align="center" bgcolor="${C.amber}" style="background:${C.amber};border-radius:12px;"><a href="${esc(url)}" style="display:block;padding:18px 24px;font-family:${DISPLAY};font-size:19px;font-weight:800;color:${C.onAmber};text-decoration:none;">Open NSO Tracker &rarr;</a></td></tr></table>
      <div style="font-family:${SANS};font-size:12px;line-height:16px;letter-spacing:2px;text-transform:uppercase;font-weight:700;color:${C.muted};margin:0 0 6px;">How to sign in</div>
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
        ${step(1, `Enter your <b style="color:${C.cream};">Employee ID</b> and this email address.`)}
        ${step(2, "We email you a 6-digit code.")}
        ${step(3, "Type it in. No password to remember.")}
      </table>
      <p style="margin:26px 0 0;padding-top:20px;border-top:1px solid ${C.line};font-size:13px;line-height:20px;color:${C.muted};">Button not working? Copy this link into your browser:<br><span style="font-family:${MONO};color:${C.amber};word-break:break-all;">${esc(url)}</span></p>`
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
