import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { internal } from "./_generated/api";
import { safeEqual } from "./security";

const http = httpRouter();

// Departments the webhook may assign. "Admin" is deliberately absent: an
// outside system must never be able to create or promote an administrator.
const WEBHOOK_DEPARTMENTS = [
  "BD",
  "Legal",
  "Finance",
  "Projects",
  "SupplyChain",
  "HR",
  "Training",
  "NSO_Ops",
] as const;
type WebhookDepartment = (typeof WEBHOOK_DEPARTMENTS)[number];

function json(body: unknown, status: number) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const isStr = (x: unknown, max = 200): x is string =>
  typeof x === "string" && x.trim().length > 0 && x.length <= max;

http.route({
  path: "/webhooks/sync-employee",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    // The secret is mandatory. If it isn't configured, the endpoint is closed.
    const secret = process.env.PRISM_SYNC_SECRET;
    if (!secret) return json({ error: "Webhook not configured" }, 503);

    const signature = request.headers.get("X-Prism-Signature");
    if (!signature || !(await safeEqual(signature, secret))) {
      return json({ error: "Unauthorized" }, 401);
    }

    let data: Record<string, unknown> | null;
    try {
      data = await request.json();
    } catch {
      return json({ error: "Invalid JSON" }, 400);
    }

    if (
      !data ||
      !isStr(data.employeeId, 50) ||
      !isStr(data.name) ||
      !isStr(data.email, 254) ||
      !data.email.includes("@") ||
      !isStr(data.phone, 30) ||
      !(WEBHOOK_DEPARTMENTS as readonly unknown[]).includes(data.department) ||
      (data.isActive !== undefined && typeof data.isActive !== "boolean")
    ) {
      return json({ error: "Invalid payload" }, 400);
    }

    try {
      await ctx.runMutation(internal.employees.upsertCachedEmployee, {
        employeeId: data.employeeId,
        name: data.name,
        email: data.email,
        phone: data.phone,
        department: data.department as WebhookDepartment,
        isActive: (data.isActive as boolean | undefined) ?? true,
      });
      return json({ success: true }, 200);
    } catch {
      return json({ error: "Failed to process webhook" }, 500);
    }
  }),
});

export default http;
