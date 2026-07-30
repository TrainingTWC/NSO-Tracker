import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { api } from "./_generated/api";

const http = httpRouter();

http.route({
  path: "/webhooks/sync-employee",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    // Verify signature
    const signature = request.headers.get("X-Prism-Signature");
    const secret = (process as any).env.PRISM_SYNC_SECRET as string | undefined;

    if (secret && signature !== secret) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { "Content-Type": "application/json" } }
      );
    }

    try {
      const data = await request.json();

      await ctx.runMutation(api.employees.upsertCachedEmployee, {
        employeeId: data.employeeId,
        name: data.name,
        email: data.email,
        phone: data.phone,
        department: data.department,
        isActive: data.isActive ?? true,
      });

      return new Response(
        JSON.stringify({ success: true }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    } catch (error) {
      return new Response(
        JSON.stringify({ error: "Failed to process webhook" }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }
  }),
});

export default http;
