import { mutation, query } from "./_generated/server";
import { v, ConvexError } from "convex/values";
import { getAuthenticatedUser, enforceDepartment, isAdminUser } from "./employees";
import { bdPipelineValues } from "./schema";

// ─── Statutory Task Templates ───────────────────────────────────
// Offset in days from Agreement Signed date
const TASK_TEMPLATES = [
  { department: "Legal", taskName: "Agreement Signing", offsetDays: 15 },
  { department: "Legal", taskName: "Operating License", offsetDays: 45 },
  { department: "Finance", taskName: "Commercial Disbursements", offsetDays: 20 },
  { department: "Projects", taskName: "Civil Work", offsetDays: 35 },
  { department: "Projects", taskName: "Electrical & Plumbing", offsetDays: 40 },
  { department: "Projects", taskName: "Interior & Fitouts", offsetDays: 45 },
  { department: "SupplyChain", taskName: "Equipment Sourcing", offsetDays: 40 },
  { department: "SupplyChain", taskName: "Inventory Sourcing", offsetDays: 45 },
  { department: "HR", taskName: "Staff Recruitment", offsetDays: 35 },
  { department: "Training", taskName: "Staff Training", offsetDays: 45 },
  { department: "NSO_Ops", taskName: "Operations Handover", offsetDays: 50 },
  { department: "NSO_Ops", taskName: "Operational Dry Run", offsetDays: 55 },
];

function addDays(isoDate: string, days: number): string {
  const d = new Date(isoDate);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString();
}

// ─── Generate Upload URL (NSO Docket PDF) ───────────────────────
export const generateUploadUrl = mutation({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    const user = await getAuthenticatedUser(ctx, args.token);
    enforceDepartment(user, ["BD"]);
    return await ctx.storage.generateUploadUrl();
  },
});

// ─── Create Site (starts at PIPELINE) ───────────────────────────
export const createSite = mutation({
  args: {
    token: v.string(),
    storeId: v.string(),
    name: v.string(),
    address: v.string(),
    city: v.string(),
    state: v.string(),
    pincode: v.string(),
    region: v.optional(v.string()),
    assetType: v.optional(v.string()),
    storeConcept: v.optional(v.string()),
    bdManager: v.optional(v.string()),
    relocationOrNew: v.optional(v.union(v.literal("New"), v.literal("Relocation"))),
    carpetArea: v.optional(v.number()),
    covers: v.optional(v.number()),
    rentalNotes: v.optional(v.string()),
    samAds: v.optional(v.string()),
    remark: v.optional(v.string()),
    targetDoo: v.optional(v.string()),
    bdPipeline: v.optional(bdPipelineValues),
    nsoDocketStorageId: v.optional(v.id("_storage")),
  },
  handler: async (ctx, args) => {
    const user = await getAuthenticatedUser(ctx, args.token);
    enforceDepartment(user, ["BD"]);

    // Duplicate check
    const existing = await ctx.db
      .query("stores")
      .withIndex("by_storeId", (q) => q.eq("storeId", args.storeId))
      .unique();
    if (existing) throw new ConvexError("DUPLICATE_STORE_ID");

    return await ctx.db.insert("stores", {
      storeId: args.storeId,
      name: args.name,
      locationDetails: {
        address: args.address,
        city: args.city,
        state: args.state,
        pincode: args.pincode,
      },
      targetDoo: args.targetDoo || "",
      actualProjectedDoo: "",
      status: "PIPELINE",
      createdBy: user._id,
      nsoDocketStorageId: args.nsoDocketStorageId,
      region: args.region,
      assetType: args.assetType,
      storeConcept: args.storeConcept,
      bdManager: args.bdManager,
      relocationOrNew: args.relocationOrNew,
      carpetArea: args.carpetArea,
      covers: args.covers,
      rentalNotes: args.rentalNotes,
      samAds: args.samAds,
      remark: args.remark,
      bdPipeline: args.bdPipeline,
    });
  },
});

// ─── Sign Agreement & Generate Tasks ─────────────────────────────
// The one moment a site crosses from "deal" to "operational build" —
// only reachable from SAM_APPROVED, mirrors the old lockSam gate.
export const signAgreement = mutation({
  args: {
    token: v.string(),
    storeId: v.id("stores"),
    targetDoo: v.string(), // ISO-8601
  },
  handler: async (ctx, args) => {
    const user = await getAuthenticatedUser(ctx, args.token);
    enforceDepartment(user, ["BD"]);

    const store = await ctx.db.get(args.storeId);
    if (!store) throw new ConvexError("STORE_NOT_FOUND");
    if (store.status !== "SAM_APPROVED") {
      throw new ConvexError(
        "INVALID_TRANSITION: Store must be SAM_APPROVED to sign the agreement."
      );
    }

    const signDate = new Date().toISOString();

    // Fetch standards from db, or seed them if empty
    let standards = await ctx.db.query("task_standards").collect();
    if (standards.length === 0) {
      for (const tpl of TASK_TEMPLATES) {
        await ctx.db.insert("task_standards", {
          department: tpl.department,
          taskName: tpl.taskName,
          offsetDays: tpl.offsetDays,
        });
      }
      standards = await ctx.db.query("task_standards").collect();
    }

    // Generate statutory tasks from standards
    let maxOffset = 0;
    for (const std of standards) {
      const deadline = addDays(signDate, std.offsetDays);
      if (std.offsetDays > maxOffset) {
        maxOffset = std.offsetDays;
      }
      await ctx.db.insert("tasks", {
        storeId: args.storeId,
        department: std.department,
        taskName: std.taskName,
        statutoryDeadline: deadline,
        currentClosureDate: deadline,
        isCompleted: false,
      });
    }

    // Calculate initial projected DOO
    const latestDeadline = addDays(signDate, maxOffset || 55);
    const projected =
      new Date(args.targetDoo) > new Date(latestDeadline)
        ? args.targetDoo
        : latestDeadline;

    await ctx.db.patch(args.storeId, {
      targetDoo: args.targetDoo,
      actualProjectedDoo: projected,
      status: "AGREEMENT_SIGNED",
      bdPipeline: {
        ...(store.bdPipeline || {}),
        actualAgreementSignedDate: signDate,
      },
    });

    return args.storeId;
  },
});

// ─── Transition Store Status ────────────────────────────────────
// AGREEMENT_SIGNED is deliberately unreachable here — only via signAgreement.
// UNDER_CONSTRUCTION -> HANDOVER_READY -> OPENED is deliberately unreachable
// here — only via the automatic task-driven progression in tasks.ts.
const VALID_TRANSITIONS: Record<string, string[]> = {
  PIPELINE: ["LOI_SIGNED"],
  LOI_SIGNED: ["SAM_APPROVED"],
  AGREEMENT_SIGNED: ["OPS_APPROVED"],
  OPS_APPROVED: ["UNDER_CONSTRUCTION"],
};

export const updateStatus = mutation({
  args: {
    token: v.string(),
    storeId: v.id("stores"),
    newStatus: v.string(),
  },
  handler: async (ctx, args) => {
    const user = await getAuthenticatedUser(ctx, args.token);
    enforceDepartment(user, ["BD", "NSO_Ops"]);

    const store = await ctx.db.get(args.storeId);
    if (!store) throw new ConvexError("STORE_NOT_FOUND");

    const allowed = VALID_TRANSITIONS[store.status];
    if (!allowed || !allowed.includes(args.newStatus)) {
      throw new ConvexError(
        `INVALID_TRANSITION: Cannot go from ${store.status} to ${args.newStatus}`
      );
    }

    await ctx.db.patch(args.storeId, { status: args.newStatus as any });
    return args.storeId;
  },
});

// ─── Mark Site as Dropped ────────────────────────────────────────
export const markDropped = mutation({
  args: {
    token: v.string(),
    storeId: v.id("stores"),
    droppedDate: v.string(),
    droppedReason: v.string(),
  },
  handler: async (ctx, args) => {
    const user = await getAuthenticatedUser(ctx, args.token);
    enforceDepartment(user, ["BD"]);

    const store = await ctx.db.get(args.storeId);
    if (!store) throw new ConvexError("STORE_NOT_FOUND");
    if (store.status === "OPENED" || store.status === "DROPPED") {
      throw new ConvexError(
        `INVALID_TRANSITION: Cannot drop a store that is ${store.status}.`
      );
    }

    await ctx.db.patch(args.storeId, {
      status: "DROPPED",
      droppedDate: args.droppedDate,
      droppedReason: args.droppedReason,
    });

    return args.storeId;
  },
});

// ─── Get Single Store ───────────────────────────────────────────
export const getStore = query({
  args: { token: v.string(), storeId: v.id("stores") },
  handler: async (ctx, args) => {
    await getAuthenticatedUser(ctx, args.token);
    const store = await ctx.db.get(args.storeId);
    if (!store) return null;

    const tasks = await ctx.db
      .query("tasks")
      .withIndex("by_storeId", (q) => q.eq("storeId", args.storeId))
      .collect();

    const totalTasks = tasks.length;
    const completedTasks = tasks.filter((t) => t.isCompleted).length;

    // Count snags
    const snags = tasks.filter(
      (t) => new Date(t.currentClosureDate) > new Date(t.statutoryDeadline)
    ).length;
    const criticalSnags = tasks.filter(
      (t) =>
        store.targetDoo &&
        new Date(t.currentClosureDate) > new Date(store.targetDoo)
    ).length;

    const nsoDocketUrl = store.nsoDocketStorageId
      ? await ctx.storage.getUrl(store.nsoDocketStorageId)
      : null;

    return {
      ...store,
      totalTasks,
      completedTasks,
      snags,
      criticalSnags,
      nsoDocketUrl,
    };
  },
});

// ─── List All Stores ────────────────────────────────────────────
export const listStores = query({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    await getAuthenticatedUser(ctx, args.token);
    const stores = await ctx.db.query("stores").collect();

    const results = await Promise.all(
      stores.map(async (store) => {
        const tasks = await ctx.db
          .query("tasks")
          .withIndex("by_storeId", (q) => q.eq("storeId", store._id))
          .collect();

        const totalTasks = tasks.length;
        const completedTasks = tasks.filter((t) => t.isCompleted).length;
        const snags = tasks.filter(
          (t) => new Date(t.currentClosureDate) > new Date(t.statutoryDeadline)
        ).length;
        const criticalSnags = tasks.filter(
          (t) =>
            store.targetDoo &&
            new Date(t.currentClosureDate) > new Date(store.targetDoo)
        ).length;

        // Variance in days
        let varianceDays = 0;
        if (store.targetDoo && store.actualProjectedDoo) {
          varianceDays = Math.round(
            (new Date(store.actualProjectedDoo).getTime() -
              new Date(store.targetDoo).getTime()) /
              (1000 * 60 * 60 * 24)
          );
        }

        return {
          ...store,
          totalTasks,
          completedTasks,
          snags,
          criticalSnags,
          varianceDays,
        };
      })
    );

    return results;
  },
});

// ─── List All Stores With Tasks (bulk grid editor) ──────────────
export const listStoresWithTasks = query({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    await getAuthenticatedUser(ctx, args.token);
    const stores = await ctx.db.query("stores").collect();
    return await Promise.all(
      stores.map(async (store) => {
        const tasks = await ctx.db
          .query("tasks")
          .withIndex("by_storeId", (q) => q.eq("storeId", store._id))
          .collect();
        return { ...store, tasks };
      })
    );
  },
});

// ─── Update Store Details (single-page Site Editor save) ───────
export const updateStore = mutation({
  args: {
    token: v.string(),
    storeId: v.id("stores"),
    newStoreId: v.optional(v.string()), // rename the human-facing Store ID
    name: v.string(),
    address: v.string(),
    city: v.string(),
    state: v.string(),
    pincode: v.string(),
    targetDoo: v.optional(v.string()),
    region: v.optional(v.string()),
    assetType: v.optional(v.string()),
    storeConcept: v.optional(v.string()),
    bdManager: v.optional(v.string()),
    relocationOrNew: v.optional(v.union(v.literal("New"), v.literal("Relocation"))),
    carpetArea: v.optional(v.number()),
    covers: v.optional(v.number()),
    rentalNotes: v.optional(v.string()),
    samAds: v.optional(v.string()),
    remark: v.optional(v.string()),
    bdPipeline: v.optional(bdPipelineValues),
    nsoDocketStorageId: v.optional(v.id("_storage")),
  },
  handler: async (ctx, args) => {
    const user = await getAuthenticatedUser(ctx, args.token);
    enforceDepartment(user, ["BD"]); // Allows Admin (via bypass) and BD department

    const store = await ctx.db.get(args.storeId);
    if (!store) throw new ConvexError("STORE_NOT_FOUND");

    const patchData: any = {
      name: args.name,
      locationDetails: {
        address: args.address,
        city: args.city,
        state: args.state,
        pincode: args.pincode,
      },
      region: args.region,
      assetType: args.assetType,
      storeConcept: args.storeConcept,
      bdManager: args.bdManager,
      relocationOrNew: args.relocationOrNew,
      carpetArea: args.carpetArea,
      covers: args.covers,
      rentalNotes: args.rentalNotes,
      samAds: args.samAds,
      remark: args.remark,
      bdPipeline: args.bdPipeline,
    };

    if (args.targetDoo !== undefined) {
      patchData.targetDoo = args.targetDoo;
    }

    if (args.nsoDocketStorageId !== undefined) {
      patchData.nsoDocketStorageId = args.nsoDocketStorageId;
    }

    if (args.newStoreId !== undefined && args.newStoreId !== store.storeId) {
      if (!args.newStoreId.trim()) throw new ConvexError("STORE_ID_REQUIRED");
      const dup = await ctx.db
        .query("stores")
        .withIndex("by_storeId", (q) => q.eq("storeId", args.newStoreId!))
        .unique();
      if (dup) throw new ConvexError("DUPLICATE_STORE_ID");
      patchData.storeId = args.newStoreId;
    }

    await ctx.db.patch(args.storeId, patchData);
    return args.storeId;
  },
});

// ─── Delete Store (Admin only) ──────────────────────────────────
export const deleteStore = mutation({
  args: {
    token: v.string(),
    storeId: v.id("stores"),
  },
  handler: async (ctx, args) => {
    const user = await getAuthenticatedUser(ctx, args.token);
    if (!isAdminUser(user)) {
      throw new ConvexError("FORBIDDEN: Only Admins can delete a store.");
    }

    const store = await ctx.db.get(args.storeId);
    if (!store) throw new ConvexError("STORE_NOT_FOUND");

    const tasks = await ctx.db
      .query("tasks")
      .withIndex("by_storeId", (q) => q.eq("storeId", args.storeId))
      .collect();
    for (const task of tasks) {
      await ctx.db.delete(task._id);
    }

    const history = await ctx.db
      .query("timeline_history")
      .withIndex("by_storeId", (q) => q.eq("storeId", args.storeId))
      .collect();
    for (const entry of history) {
      await ctx.db.delete(entry._id);
    }

    if (store.nsoDocketStorageId) {
      await ctx.storage.delete(store.nsoDocketStorageId);
    }

    await ctx.db.delete(args.storeId);
    return args.storeId;
  },
});
