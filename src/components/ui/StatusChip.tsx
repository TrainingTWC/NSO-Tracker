import { formatStatus, getStatusChipClass } from "../../lib/utils";

export function StatusChip({ status }: { status: string }) {
  return <span className={getStatusChipClass(status)}>{formatStatus(status)}</span>;
}
