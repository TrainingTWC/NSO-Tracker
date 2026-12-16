import { useState } from "react";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { useAuth } from "../lib/auth-context";
import { formatDepartment, getStatusBucket, STATUS_BUCKET_COLORS, STATUS_BUCKET_LABELS, type StatusBucket } from "../lib/utils";
import { PageHeader } from "../components/ui/PageHeader";
import { PageSkeleton } from "../components/ui/PageSkeleton";
import { Card } from "../components/ui/Card";
import { Segmented } from "../components/ui/Segmented";

const BUCKET_ORDER: StatusBucket[] = ["PIPELINE", "ACTIVE", "HANDOVER_READY", "OPENED", "DROPPED"];

type View = "charts" | "tables";

function Kpi({ label, value, line, color }: { label: string; value: React.ReactNode; line: string; color?: string }) {
  return (
    <div className="card" style={{ padding: 20 }}>
      <div className="t-over">{label}</div>
      <div
        className="display text-[32px] md:text-[44px]"
        style={{ lineHeight: "44px", marginTop: 10, color: color ?? "var(--ink)", fontVariantNumeric: "tabular-nums" }}
      >
        {value}
      </div>
      <div className="t-sm muted" style={{ marginTop: 6 }}>
        {line}
      </div>
    </div>
  );
}

export default function Analytics() {
  const { token } = useAuth();
  const stores = useQuery(api.stores.listStores, token ? { token } : "skip");
  const [view, setView] = useState<View>("charts");

  if (stores === undefined) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
        <PageHeader title="Analytics" />
        <PageSkeleton variant="page" />
      </div>
    );
  }

  const totalStores = stores.length;
  const bucketCounts: Record<StatusBucket, number> = { PIPELINE: 0, ACTIVE: 0, HANDOVER_READY: 0, OPENED: 0, DROPPED: 0 };
  for (const s of stores) bucketCounts[getStatusBucket(s.status)]++;

  const openedStores = bucketCounts.OPENED;
  const activeStores = bucketCounts.ACTIVE;
  const totalSnags = stores.reduce((sum, s) => sum + s.snags, 0);
  const criticalSnags = stores.reduce((sum, s) => sum + s.criticalSnags, 0);
  const underConstruction = stores.filter((s) => s.status === "UNDER_CONSTRUCTION" && s.varianceDays > 0);
  const avgDelay =
    underConstruction.length > 0
      ? Math.round(underConstruction.reduce((sum, s) => sum + s.varianceDays, 0) / underConstruction.length)
      : 0;
  const openedShare = totalStores > 0 ? Math.round((openedStores / totalStores) * 100) : 0;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <PageHeader
        title="Analytics"
        subtitle="Where openings slip, and which teams own the delays."
        actions={
          <div className="[&_.seg_button]:min-w-[80px]">
            <Segmented<View>
              label="View"
              options={[
                { value: "charts", label: "Charts" },
                { value: "tables", label: "Tables" },
              ]}
              value={view}
              onChange={setView}
            />
          </div>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Kpi label="Sites tracked" value={totalStores} line={`${openedStores} opened · ${activeStores} in active build`} />
        <Kpi label="Snags" value={totalSnags} color="var(--late)" line={`${criticalSnags} critical · move an opening date`} />
        <Kpi
          label="Avg delay"
          value={`+${avgDelay} days`}
          color="var(--risk)"
          line="Late sites under construction"
        />
        <Kpi label="Opened share" value={`${openedShare}%`} line={`${openedStores} of ${totalStores} tracked sites`} />
      </div>

      <div className="flex flex-wrap gap-6 items-start">
        <div style={{ flex: "3 1 520px", minWidth: 0 }}>
          <DepartmentSnagCard view={view} />
        </div>

        <div style={{ flex: "2 1 380px", minWidth: 0 }}>
          <Card title="Sites by stage">
            <StageSummary counts={bucketCounts} total={totalStores} />
          </Card>
        </div>
      </div>
    </div>
  );
}

function StageSummary({ counts, total }: { counts: Record<StatusBucket, number>; total: number }) {
  const label = BUCKET_ORDER.map((b) => `${STATUS_BUCKET_LABELS[b]} ${counts[b]}`).join(", ");
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div
        role="img"
        aria-label={`Sites by stage: ${label}`}
        style={{ display: "flex", gap: 2, height: 28, borderRadius: 4, overflow: "hidden" }}
      >
        {BUCKET_ORDER.filter((b) => counts[b] > 0).map((b) => (
          <span key={b} style={{ flex: counts[b], background: STATUS_BUCKET_COLORS[b] }} />
        ))}
      </div>
      <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 10 }}>
        {BUCKET_ORDER.map((b) => {
          const pct = total > 0 ? Math.round((counts[b] / total) * 100) : 0;
          return (
            <li key={b} style={{ display: "grid", gridTemplateColumns: "12px minmax(0,1fr) auto 56px", alignItems: "center", gap: 10 }}>
              <span aria-hidden="true" style={{ width: 12, height: 12, borderRadius: 3, background: STATUS_BUCKET_COLORS[b] }} />
              <span className="t-sm">{STATUS_BUCKET_LABELS[b]}</span>
              <span className="mono t-sm" style={{ fontWeight: 700 }}>{counts[b]}</span>
              <span className="mono t-xs muted" style={{ textAlign: "right" }}>{pct}%</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function DepartmentSnagCard({ view }: { view: View }) {
  const { token } = useAuth();
  const metrics = useQuery(api.tasks.getDepartmentMetrics, token ? { token } : "skip");

  return (
    <Card title="Snags by department">
      {metrics === undefined ? (
        <div className="t-sm muted" style={{ padding: "24px 0", textAlign: "center" }}>
          Loading department metrics…
        </div>
      ) : view === "tables" ? (
        <div className="tbl-box">
          <table className="tbl">
            <thead>
              <tr>
                <th scope="col">Department</th>
                <th scope="col" className="num" style={{ textAlign: "right" }}>Snags</th>
                <th scope="col" className="num" style={{ textAlign: "right" }}>Avg delay</th>
              </tr>
            </thead>
            <tbody>
              {[...metrics]
                .sort((a, b) => b.snags - a.snags)
                .map((m) => (
                  <tr key={m.department}>
                    <th scope="row" style={{ textAlign: "left", fontWeight: 600, color: "var(--ink)" }}>{formatDepartment(m.department)}</th>
                    <td className="num">{m.snags}</td>
                    <td className="num">+{m.avgDelay}d</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      ) : (
        <DepartmentBars metrics={metrics} />
      )}
    </Card>
  );
}

function DepartmentBars({ metrics }: { metrics: { department: string; snags: number; avgDelay: number }[] }) {
  const sorted = [...metrics].sort((a, b) => b.snags - a.snags);
  const max = Math.max(...sorted.map((m) => m.snags), 1);
  return (
    <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 14 }}>
      {sorted.map((m) => {
        const text = `${m.snags} · avg +${m.avgDelay}d`;
        const pct = (m.snags / max) * 100;
        return (
          <li key={m.department} title={`${formatDepartment(m.department)}: ${text}`} style={{ display: "grid", gridTemplateColumns: "150px minmax(0,1fr) auto", gap: 12, alignItems: "center" }}>
            <span className="t-sm" style={{ fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {formatDepartment(m.department)}
            </span>
            <span style={{ height: 14, borderBottom: "1px solid var(--line-2)", display: "block", position: "relative" }}>
              <span
                style={{
                  display: "block",
                  height: 14,
                  width: `${pct}%`,
                  minWidth: m.snags > 0 ? 4 : 0,
                  background: "var(--viz-bar)",
                  borderRadius: "0 4px 4px 0",
                }}
              />
            </span>
            <span className="mono t-xs" style={{ whiteSpace: "nowrap", color: "var(--ink-2)" }}>{text}</span>
          </li>
        );
      })}
    </ul>
  );
}
