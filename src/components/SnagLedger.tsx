import type { FunctionReturnType } from "convex/server";

import type { api } from "../../convex/_generated/api";
import { daysDiff, formatDepartment, formatIST } from "../lib/utils";
import { EmptyState } from "./ui/EmptyState";
import { Card } from "./ui/Card";
import { DelayTag } from "./ui/Tag";
import { ScrollText, User } from "lucide-react";

export type HistoryEntry = FunctionReturnType<typeof api.tasks.getStoreHistory>[number];

interface Props {
  history: HistoryEntry[] | undefined;
}

/** Snag log: every closure-date change with its reason, newest first. Data is loaded by the parent. */
export default function SnagLedger({ history }: Props) {
  if (history === undefined) {
    return (
      <Card>
        <div aria-busy="true" role="status" className="skel" style={{ height: 120 }} />
      </Card>
    );
  }

  if (history.length === 0) {
    return (
      <Card padded={false}>
        <EmptyState
          icon={ScrollText}
          title="No date changes"
          body="Every change to a task's closure date, with its reason, will be listed here."
        />
      </Card>
    );
  }

  return (
    <Card padded={false}>
      <ol style={{ listStyle: "none", margin: 0, padding: 0 }}>
        {history.map((entry) => {
          const shift = daysDiff(entry.newDate, entry.oldDate);
          const dot = shift > 0 ? "var(--late)" : shift < 0 ? "var(--ok)" : "var(--ink-3)";
          return (
            <li
              key={entry._id}
              style={{ display: "flex", gap: 14, padding: "16px 20px", borderTop: "1px solid var(--line)", flexWrap: "wrap", justifyContent: "space-between" }}
            >
              <div style={{ display: "flex", gap: 12, minWidth: 0, flex: "1 1 320px" }}>
                <span aria-hidden="true" style={{ width: 10, height: 10, borderRadius: "50%", background: dot, marginTop: 6, flex: "none" }} />
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <span style={{ fontWeight: 600 }}>{entry.taskName}</span>
                    <span className="pill" style={{ height: 20, fontSize: 11 }}>
                      {formatDepartment(entry.taskDepartment)}
                    </span>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginTop: 6 }}>
                    <span className="mono t-sm muted">{formatIST(entry.oldDate, "dd MMM yyyy")}</span>
                    <span aria-hidden="true" className="muted">→</span>
                    <span className="mono t-sm" style={{ fontWeight: 600 }}>{formatIST(entry.newDate, "dd MMM yyyy")}</span>
                    {shift !== 0 && <DelayTag days={shift} />}
                  </div>
                  <p className="t-sm soft" style={{ margin: "8px 0 0", fontStyle: "italic" }}>
                    &ldquo;{entry.reason}&rdquo;
                  </p>
                </div>
              </div>
              <div style={{ textAlign: "right", flex: "0 0 auto" }}>
                <div className="t-sm" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <User aria-hidden="true" style={{ width: 14, height: 14 }} />
                  {entry.updatedByName}
                </div>
                <div className="mono t-xs muted" style={{ marginTop: 2 }}>
                  {formatIST(new Date(entry.createdAt).toISOString(), "dd MMM yyyy HH:mm")}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}
