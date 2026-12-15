import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const departmentValues = v.union(
  v.literal("Admin"),
  v.literal("BD"),
  v.literal("Legal"),
  v.literal("Finance"),
  v.literal("Projects"),
  v.literal("SupplyChain"),
  v.literal("HR"),
  v.literal("Training"),
  v.literal("NSO_Ops")
);

export const storeStatusValues = v.union(
  v.literal("PIPELINE"),
  v.literal("LOI_SIGNED"),
  v.literal("SAM_APPROVED"),
  v.literal("AGREEMENT_SIGNED"),
  v.literal("OPS_APPROVED"),
  v.literal("UNDER_CONSTRUCTION"),
  v.literal("HANDOVER_READY"),
  v.literal("OPENED"),
  v.literal("DROPPED")
);

// ─── BD Pipeline Milestones (pre-agreement deal-funnel dates) ───
export const bdPipelineValues = v.object({
  bdVisitDate: v.optional(v.string()),
  opsVisitDate: v.optional(v.string()),
  docVerificationDate: v.optional(v.string()),
  servicesAvailabilityDate: v.optional(v.string()),
  layoutInitiateDate: v.optional(v.string()),
  layoutClosureDate: v.optional(v.string()),
  bdNegotiationDate: v.optional(v.string()),
  lfrDocSubmittedDate: v.optional(v.string()),
  draftLoiSharedDate: v.optional(v.string()),
  showcashPreSamDate: v.optional(v.string()),
  preSamDate: v.optional(v.string()),
  firstProposedSamDate: v.optional(v.string()),
  samApprovalDate: v.optional(v.string()),
  loiDdrInitiateDate: v.optional(v.string()),
  sdrPlanDate: v.optional(v.string()),
  sdrReceivedDate: v.optional(v.string()),
  depositInitiateDate: v.optional(v.string()),
  agreementRevertLlDate: v.optional(v.string()),
  agreementClosureDate: v.optional(v.string()),
  ddrReportDate: v.optional(v.string()),
  agreementSigningLlDate: v.optional(v.string()),
  agreementSigningTwcDate: v.optional(v.string()),
  actualAgreementSignedDate: v.optional(v.string()),
  agreementRegistration: v.optional(
    v.union(v.literal("Yes"), v.literal("No"), v.literal("Notarized"))
  ),
  constructionPlanDate: v.optional(v.string()),
  constructionStartDate: v.optional(v.string()),
  handoverDate: v.optional(v.string()),
});

export default defineSchema({
  // ─── Employees (created by a Super Admin in the app) ───────────────────────
  employees: defineTable({
    employeeId: v.string(),
    name: v.string(),
    email: v.string(),
    phone: v.string(),
    department: departmentValues,
    isActive: v.boolean(),
    role: v.optional(v.union(v.literal("SuperAdmin"), v.literal("Admin"), v.literal("Creator"), v.literal("Editor"), v.literal("Viewer"))),
    designation: v.optional(v.string()),
  })
    .index("by_email", ["email"])
    .index("by_employeeId", ["employeeId"]),

  // ─── Role Permissions Matrix ──────────────────────────────────
  role_permissions: defineTable({
    designationOrRole: v.string(), // e.g., "BD Executive", "Projects Lead", "SuperAdmin"
    canCreateStore: v.boolean(),
    canLockSam: v.boolean(),
    canUpdateTasks: v.boolean(),
    canToggleComplete: v.boolean(),
    canEditSettings: v.boolean(),
  }).index("by_role", ["designationOrRole"]),

  // ─── Task Standards (Baseline offsets) ────────────────────────
  task_standards: defineTable({
    department: v.string(),
    taskName: v.string(),
    offsetDays: v.number(),
    description: v.optional(v.string()), // Rich notes / instructions for the milestone
  }).index("by_department", ["department"]),

  // ─── Auth: password credentials (kept apart from employees so a hash can
  // never leak through an employee query). No row = not invited = can't log in.
  credentials: defineTable({
    employeeId: v.id("employees"),
    hash: v.string(), // scrypt$N$r$p$salt$hash
    mustChange: v.optional(v.boolean()), // legacy (temp-password flow); unused now
    failedCount: v.number(), // wrong passwords since last success / lockout
    lockedUntil: v.optional(v.number()),
    updatedAt: v.number(),
  }).index("by_employeeId", ["employeeId"]),

  // ─── Auth: invite links. Only a SHA-256 of the secret link token is stored.
  invites: defineTable({
    employeeId: v.id("employees"),
    tokenHash: v.string(),
    expiresAt: v.number(),
    createdAt: v.number(),
  })
    .index("by_tokenHash", ["tokenHash"])
    .index("by_employeeId", ["employeeId"]),

  // ─── Auth: Sessions ──────────────────────────────────────────
  sessions: defineTable({
    employeeId: v.id("employees"),
    token: v.string(),
    expiresAt: v.number(), // Date.now() + 24h
  })
    .index("by_token", ["token"])
    .index("by_employeeId", ["employeeId"]),

  // ─── Stores ───────────────────────────────────────────────────
  stores: defineTable({
    storeId: v.string(), // e.g., BLR-001
    name: v.string(),
    locationDetails: v.object({
      address: v.string(),
      city: v.string(),
      state: v.string(),
      pincode: v.string(),
    }),
    targetDoo: v.string(), // ISO-8601 UTC — tentative/target opening date
    actualProjectedDoo: v.string(), // ISO-8601 UTC (recalculated)
    status: storeStatusValues,
    createdBy: v.id("employees"),
    nsoDocketStorageId: v.optional(v.id("_storage")), // NSO docket PDF, visible to all departments

    // ─── Site classification ─────────────────────────────────────
    region: v.optional(v.string()), // e.g. North, South, East, West, Central
    assetType: v.optional(v.string()), // e.g. Airport, Mall, HS Cafe, Highway, Hospital
    storeConcept: v.optional(v.string()), // e.g. Full Dine in, Grab & Go, ZIP Cafe, Kiosk
    bdManager: v.optional(v.string()),
    relocationOrNew: v.optional(v.union(v.literal("New"), v.literal("Relocation"))),
    carpetArea: v.optional(v.number()), // sq ft
    covers: v.optional(v.number()), // seating count
    rentalNotes: v.optional(v.string()),
    samAds: v.optional(v.string()), // Average Daily Sales projection, free-text (currency formatted)
    remark: v.optional(v.string()),

    // ─── Dropped-deal tracking ──────────────────────────────────
    droppedDate: v.optional(v.string()),
    droppedReason: v.optional(v.string()),

    // ─── BD pipeline milestone dates ────────────────────────────
    bdPipeline: v.optional(bdPipelineValues),
  })
    .index("by_status", ["status"])
    .index("by_storeId", ["storeId"]),

  // ─── Tasks (per-department, per-store) ────────────────────────
  tasks: defineTable({
    storeId: v.id("stores"),
    department: v.string(),
    taskName: v.string(),
    statutoryDeadline: v.string(), // Baseline ISO-8601 UTC
    currentClosureDate: v.string(), // Mutated ISO-8601 UTC
    isCompleted: v.boolean(),
  })
    .index("by_storeId", ["storeId"])
    .index("by_department", ["department"]),

  // ─── Timeline History (append-only snag ledger) ───────────────
  timeline_history: defineTable({
    taskId: v.id("tasks"),
    storeId: v.id("stores"),
    oldDate: v.string(),
    newDate: v.string(),
    reason: v.string(),
    updatedBy: v.id("employees"),
    createdAt: v.number(), // Date.now()
  })
    .index("by_taskId", ["taskId"])
    .index("by_storeId", ["storeId"]),
});
