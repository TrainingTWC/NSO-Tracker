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

/** Get status badge class */
export function getStatusBadgeClass(status: string): string {
  const map: Record<string, string> = {
    PIPELINE: "badge-pipeline",
    LOI_SIGNED: "badge-loi-signed",
    SAM_APPROVED: "badge-sam-approved",
    AGREEMENT_SIGNED: "badge-agreement-signed",
    OPS_APPROVED: "badge-ops-approved",
    UNDER_CONSTRUCTION: "badge-under-construction",
    HANDOVER_READY: "badge-handover-ready",
    OPENED: "badge-opened",
    DROPPED: "badge-dropped",
  };
  return `badge ${map[status] || "badge-pipeline"}`;
}

/** Format status label for display */
export function formatStatus(status: string): string {
  const map: Record<string, string> = {
    PIPELINE: "Pipeline",
    LOI_SIGNED: "LOI Signed",
    SAM_APPROVED: "SAM Approved",
    AGREEMENT_SIGNED: "Agreement Signed",
    OPS_APPROVED: "Ops Approved",
    UNDER_CONSTRUCTION: "Under Construction",
    HANDOVER_READY: "Handover Ready",
    OPENED: "Opened",
    DROPPED: "Dropped",
  };
  return map[status] || status;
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

export const STATUS_BUCKET_COLORS: Record<StatusBucket, string> = {
  PIPELINE: "#F59E0B",
  ACTIVE: "#6366F1",
  HANDOVER_READY: "#10B981",
  OPENED: "#38BDF8",
  DROPPED: "#64748B",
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
