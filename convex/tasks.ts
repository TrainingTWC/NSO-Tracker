import { mutation, query } from "./_generated/server";
import { v, ConvexError } from "convex/values";
import { getAuthenticatedUser, enforceDepartment } from "./employees";

// ─── Update Task Timeline (append-only) ─────────────────────────
export const updateTaskTimeline = mutation({
  args: {
    token: v.string(),
    taskId: v.id("tasks"),
    newDate: v.string(), // ISO-8601
    reason: v.string(),
  },
  handler: async (ctx, args) => {
    const user = await getAuthenticatedUser(ctx, args.token);

    const task = await ctx.db.get(args.taskId);
    if (!task) throw new ConvexError("TASK_NOT_FOUND");

    // RBAC: only the assigned department (or Admin) can update
    enforceDepartment(user, [task.department]);

    // Verify store is not ledger-locked (OPENED or DROPPED)
    const store = await ctx.db.get(task.storeId);
    if (!store) throw new ConvexError("STORE_NOT_FOUND");
    if (store.status === "OPENED" || store.status === "DROPPED") {
      throw new ConvexError(`LEDGER_LOCKED: Store is ${store.status}. No changes allowed.`);
    }

    // Append to timeline_history (never overwrite)
    await ctx.db.insert("timeline_history", {
      taskId: args.taskId,
      storeId: task.storeId,
      oldDate: task.currentClosureDate,
      newDate: args.newDate,
      reason: args.reason,
      updatedBy: user._id,
      createdAt: Date.now(),
    });

    // Patch the master task
    await ctx.db.patch(args.taskId, {
      currentClosureDate: args.newDate,
    });

    // Recalculate store's actualProjectedDoo
    await recalculateProjectedDoo(ctx, task.storeId);

    // Automatically progress store status
    await autoUpdateStoreStatus(ctx, task.storeId);

    return args.taskId;
  },
});

// ─── Toggle Task Complete ───────────────────────────────────────
export const toggleTaskComplete = mutation({
  args: {
    token: v.string(),
    taskId: v.id("tasks"),
  },
  handler: async (ctx, args) => {
    const user = await getAuthenticatedUser(ctx, args.token);

    const task = await ctx.db.get(args.taskId);
    if (!task) throw new ConvexError("TASK_NOT_FOUND");

    enforceDepartment(user, [task.department]);

    const store = await ctx.db.get(task.storeId);
    if (!store) throw new ConvexError("STORE_NOT_FOUND");
    if (store.status === "OPENED" || store.status === "DROPPED") {
      throw new ConvexError(`LEDGER_LOCKED: Store is ${store.status}.`);
    }

    await ctx.db.patch(args.taskId, {
      isCompleted: !task.isCompleted,
    });

    // Automatically progress store status
    await autoUpdateStoreStatus(ctx, task.storeId);

    return args.taskId;
  },
});

// ─── Get Store Tasks (grouped by department) ────────────────────
export const getStoreTasks = query({
  args: { token: v.string(), storeId: v.id("stores") },
  handler: async (ctx, args) => {
    await getAuthenticatedUser(ctx, args.token);
    const tasks = await ctx.db
      .query("tasks")
      .withIndex("by_storeId", (q) => q.eq("storeId", args.storeId))
      .collect();

    return tasks;
  },
});

// ─── Get Timeline History for a Task ────────────────────────────
export const getTaskHistory = query({
  args: { token: v.string(), taskId: v.id("tasks") },
  handler: async (ctx, args) => {
    await getAuthenticatedUser(ctx, args.token);
    const history = await ctx.db
      .query("timeline_history")
      .withIndex("by_taskId", (q) => q.eq("taskId", args.taskId))
      .collect();

    // Enrich with employee names
    const enriched = await Promise.all(
      history.map(async (h) => {
        const emp = await ctx.db.get(h.updatedBy);
        return {
          ...h,
          updatedByName: emp?.name ?? "Unknown",
          updatedByDept: emp?.department ?? "Unknown",
        };
      })
    );

    return enriched.sort((a, b) => a.createdAt - b.createdAt);
  },
});

// ─── Get All Timeline History for a Store ───────────────────────
export const getStoreHistory = query({
  args: { token: v.string(), storeId: v.id("stores") },
  handler: async (ctx, args) => {
    await getAuthenticatedUser(ctx, args.token);
    const history = await ctx.db
      .query("timeline_history")
      .withIndex("by_storeId", (q) => q.eq("storeId", args.storeId))
      .collect();

    const enriched = await Promise.all(
      history.map(async (h) => {
        const emp = await ctx.db.get(h.updatedBy);
        const task = await ctx.db.get(h.taskId);
        return {
          ...h,
          updatedByName: emp?.name ?? "Unknown",
          updatedByDept: emp?.department ?? "Unknown",
          taskName: task?.taskName ?? "Unknown Task",
          taskDepartment: task?.department ?? "Unknown",
        };
      })
    );

    return enriched.sort((a, b) => b.createdAt - a.createdAt);
  },
});

// ─── Recalculate Projected DOO ──────────────────────────────────
async function recalculateProjectedDoo(ctx: any, storeId: any) {
  const store = await ctx.db.get(storeId);
  if (!store) return;

  const tasks = await ctx.db
    .query("tasks")
    .withIndex("by_storeId", (q: any) => q.eq("storeId", storeId))
    .collect();

  if (tasks.length === 0) return;

  // Projected DOO = Max(targetDoo, latest currentClosureDate)
  let latestDate = new Date(store.targetDoo || "2000-01-01");
  for (const task of tasks) {
    const taskDate = new Date(task.currentClosureDate);
    if (taskDate > latestDate) {
      latestDate = taskDate;
    }
  }

  await ctx.db.patch(storeId, {
    actualProjectedDoo: latestDate.toISOString(),
  });
}

// ─── Automatic Store Status Progression ─────────────────────────
// Only runs once a site has reached the operational build phase — the
// BD deal-funnel stages (PIPELINE..OPS_APPROVED) are manual-only, and
// OPENED/DROPPED are terminal ledger-locked states handled elsewhere.
const AUTO_PROGRESSION_TIER = ["UNDER_CONSTRUCTION", "HANDOVER_READY", "OPENED"];

async function autoUpdateStoreStatus(ctx: any, storeId: any) {
  const store = await ctx.db.get(storeId);
  if (!store || !AUTO_PROGRESSION_TIER.includes(store.status)) return;

  const tasks = await ctx.db
    .query("tasks")
    .withIndex("by_storeId", (q: any) => q.eq("storeId", storeId))
    .collect();

  if (tasks.length === 0) return;

  const allCompleted = tasks.every((t: any) => t.isCompleted);
  let targetStatus = store.status;

  if (allCompleted) {
    const now = new Date();
    const projected = new Date(store.actualProjectedDoo);
    if (now >= projected) {
      targetStatus = "OPENED";
    } else {
      targetStatus = "HANDOVER_READY";
    }
  } else {
    if (store.status === "HANDOVER_READY" || store.status === "OPENED") {
      targetStatus = "UNDER_CONSTRUCTION";
    }
  }

  if (store.status !== targetStatus) {
    await ctx.db.patch(storeId, { status: targetStatus });
  }
}


// ─── Get Departmental Performance Metrics ─────────────────────────
export const getDepartmentMetrics = query({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    await getAuthenticatedUser(ctx, args.token);
    const tasks = await ctx.db.query("tasks").collect();

    const depts = [
      "Legal",
      "Finance",
      "Projects",
      "SupplyChain",
      "HR",
      "Training",
      "NSO_Ops"
    ];

    const results = depts.map((dept) => {
      const deptTasks = tasks.filter((t) => t.department === dept);
      const total = deptTasks.length;
      const completed = deptTasks.filter((t) => t.isCompleted).length;
      
      const snags = deptTasks.filter(
        (t) => new Date(t.currentClosureDate) > new Date(t.statutoryDeadline)
      ).length;

      // Calculate average delay variance in days
      let totalDelayDays = 0;
      let delayedTasksCount = 0;

      for (const t of deptTasks) {
        const diffMs = new Date(t.currentClosureDate).getTime() - new Date(t.statutoryDeadline).getTime();
        const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));
        if (diffDays > 0) {
          totalDelayDays += diffDays;
          delayedTasksCount++;
        }
      }

      const avgDelay = delayedTasksCount > 0 ? Math.round(totalDelayDays / delayedTasksCount) : 0;

      return {
        department: dept,
        totalTasks: total,
        completedTasks: completed,
        snags,
        avgDelay,
      };
    });

    return results;
  },
});
