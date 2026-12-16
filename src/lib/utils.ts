import { format } from "date-fns";
import { toZonedTime } from "date-fns-tz";

const IST_TIMEZONE = "Asia/Kolkata";

/** Format an ISO date string to IST display */
export function formatIST(isoDate: string, fmt = "dd MMM yyyy"): string {
  if (!isoDate) return "TBD";
  try {
    const zonedDate = toZonedTime(new Date(isoDate), IST_TIMEZONE);
    return format(zonedDate, fmt);
  } catch {
    return "TBD";
  }
}

/** Get the current IST time formatted */
export function getCurrentIST(fmt = "HH:mm:ss"): string {
  const zonedDate = toZonedTime(new Date(), IST_TIMEZONE);
  return format(zonedDate, fmt);
}

/** Calculate days difference between two ISO dates */
export function daysDiff(dateA: string, dateB: string): number {
  if (!dateA || !dateB) return 0;
  try {
    const a = new Date(dateA).getTime();
    const b = new Date(dateB).getTime();
    return Math.round((a - b) / (1000 * 60 * 60 * 24));
  } catch {
    return 0;
  }
}

/** Format status label for display (sentence case; stored values are unchanged) */
export function formatStatus(status: string): string {
  const map: Record<string, string> = {
    PIPELINE: "Pipeline",
    LOI_SIGNED: "LOI signed",
    SAM_APPROVED: "SAM approved",
    AGREEMENT_SIGNED: "Agreement signed",
    OPS_APPROVED: "Ops approved",
    UNDER_CONSTRUCTION: "Under construction",
    HANDOVER_READY: "Handover ready",
    OPENED: "Opened",
    DROPPED: "Dropped",
  };
  return map[status] || status;
}

export type StatusPhase = "deal" | "build" | "ready" | "open" | "drop";

/** Lifecycle phase for a status: drives the chip colour */
export function getStatusPhase(status: string): StatusPhase {
  const map: Record<string, StatusPhase> = {
    PIPELINE: "deal",
    LOI_SIGNED: "deal",
    SAM_APPROVED: "deal",
    AGREEMENT_SIGNED: "build",
    OPS_APPROVED: "build",
    UNDER_CONSTRUCTION: "build",
    HANDOVER_READY: "ready",
    OPENED: "open",
    DROPPED: "drop",
  };
  return map[status] || "deal";
}

/** Chip class for a status, e.g. "chip chip-build" */
export function getStatusChipClass(status: string): string {
  return `chip chip-${getStatusPhase(status)}`;
}

/** Delay tone for a number of days late (+) or early (-) */
export function delayTone(days: number): "late" | "risk" | "ok" | "neutral" {
  if (days >= 7) return "late";
  if (days >= 1) return "risk";
  if (days < 0) return "ok";
  return "neutral";
}

/** Delay label: "+9d", a real minus sign for early ("−2d"), or "—" when on time */
export function formatDelay(days: number): string {
  if (days > 0) return `+${days}d`;
  if (days < 0) return `\u2212${Math.abs(days)}d`;
  return "—";
}

/** Whole calendar days from today (IST) to an ISO date (IST). Negative = past. */
export function daysUntil(iso: string): number {
  const todayKey = format(toZonedTime(new Date(), IST_TIMEZONE), "yyyy-MM-dd");
  const targetKey = format(toZonedTime(new Date(iso), IST_TIMEZONE), "yyyy-MM-dd");
  const [ty, tm, td] = todayKey.split("-").map(Number);
  const [gy, gm, gd] = targetKey.split("-").map(Number);
  const ms = Date.UTC(gy, gm - 1, gd) - Date.UTC(ty, tm - 1, td);
  return Math.round(ms / (1000 * 60 * 60 * 24));
}

/** Status funnel grouped into coarse buckets, for KPI/dashboard summaries */
export type StatusBucket = "PIPELINE" | "ACTIVE" | "HANDOVER_READY" | "OPENED" | "DROPPED";

export function getStatusBucket(status: string): StatusBucket {
  const map: Record<string, StatusBucket> = {
    PIPELINE: "PIPELINE",
    LOI_SIGNED: "PIPELINE",
    SAM_APPROVED: "PIPELINE",
    AGREEMENT_SIGNED: "ACTIVE",
    OPS_APPROVED: "ACTIVE",
    UNDER_CONSTRUCTION: "ACTIVE",
    HANDOVER_READY: "HANDOVER_READY",
    OPENED: "OPENED",
    DROPPED: "DROPPED",
  };
  return map[status] || "PIPELINE";
}

export const STATUS_BUCKET_LABELS: Record<StatusBucket, string> = {
  PIPELINE: "Pipeline",
  ACTIVE: "Active Build",
  HANDOVER_READY: "Handover Ready",
  OPENED: "Opened",
  DROPPED: "Dropped",
};

// CSS strings: use only in style={{ background: ... }}
export const STATUS_BUCKET_COLORS: Record<StatusBucket, string> = {
  PIPELINE: "var(--viz-deal)",
  ACTIVE: "var(--viz-build)",
  HANDOVER_READY: "var(--viz-ready)",
  OPENED: "var(--viz-open)",
  DROPPED: "var(--viz-drop)",
};

/** Department display label */
export function formatDepartment(dept: string): string {
  const map: Record<string, string> = {
    Admin: "Admin",
    BD: "Business Dev",
    Legal: "Legal",
    Finance: "Finance",
    Projects: "Projects",
    SupplyChain: "Supply Chain",
    HR: "Human Resources",
    Training: "Training",
    NSO_Ops: "NSO Operations",
  };
  return map[dept] || dept;
}

/** Admin and BD users see the Admin area (same rule as before). */
export function canSeeAdmin(department?: string): boolean {
  return department === "Admin" || department === "BD";
}

/** Department order used on the store page (matches the old page). */
export const DEPT_ORDER = ["Legal", "Finance", "Projects", "SupplyChain", "HR", "Training", "NSO_Ops"];
