import { useQuery } from "convex/react";
import { Link } from "react-router-dom";
import { ArrowRight, CircleCheck, LayoutDashboard, Plus, Store } from "lucide-react";
import { api } from "../../convex/_generated/api";
import { useAuth } from "../lib/auth-context";
import {
  daysUntil,
  delayTone,
  formatIST,
  getCurrentIST,
  getStatusBucket,
  STATUS_BUCKET_COLORS,
  STATUS_BUCKET_LABELS,
  type StatusBucket,
} from "../lib/utils";
import { PageHeader } from "../components/ui/PageHeader";
import { PageSkeleton } from "../components/ui/PageSkeleton";
import { Card } from "../components/ui/Card";
import { Button } from "../components/ui/Button";
import { EmptyState } from "../components/ui/EmptyState";
import { StatusChip } from "../components/ui/StatusChip";
import { DelayTag, Tag } from "../components/ui/Tag";
import { Countdown } from "../components/ui/Countdown";

const BUCKET_ORDER: StatusBucket[] = ["PIPELINE", "ACTIVE", "HANDOVER_READY", "OPENED", "DROPPED"];

function timeOfDayGreeting(): string {
  const hour = Number(getCurrentIST("H"));
  if (hour < 12) return "morning";
  if (hour < 17) return "afternoon";
  return "evening";
}

function delayWords(days: number): string {
  if (days > 0) return `${days} day${days === 1 ? "" : "s"} late`;
  if (days < 0) return `${Math.abs(days)} day${days === -1 ? "" : "s"} early`;
  return "on time";
}

function Kpi({ label, value, line, color, to }: { label: string; value: string | number; line: string; color?: string; to?: string }) {
  const body = (
    <>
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
    </>
  );
  const style = { display: "block", padding: 20 };
  return to ? (
    <Link to={to} className="card no-underline" style={{ ...style, color: "var(--ink)" }}>
      {body}
    </Link>
  ) : (
    <div className="card" style={style}>
      {body}
    </div>
  );
}

export default function Dashboard() {
  const { token, user } = useAuth();
  const stores = useQuery(api.stores.listStores, token ? { token } : "skip");
  const canCreate = user?.department === "Admin" || user?.department === "BD";

  if (stores === undefined) {
    return <PageSkeleton variant="page" />;
  }

  const firstName = user?.name?.trim().split(/\s+/)[0] ?? "";
  const greeting = `Good ${timeOfDayGreeting()}${firstName ? `, ${firstName}` : ""}`;

  if (stores.length === 0) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
        <PageHeader title={greeting} subtitle="No sites yet." />
        <Card>
          <EmptyState
            icon={Store}
            title="No sites yet"
            body="Sites you add will show up here, with their stage and delays."
            action={
              canCreate ? (
                <Button as="link" to="/dashboard/stores/new" variant="primary" icon={Plus}>
                  New site
                </Button>
              ) : undefined
            }
          />
        </Card>
      </div>
    );
  }

  // Aggregates. Same calculations as before.
  const activeBuild = stores.filter((s) => getStatusBucket(s.status) === "ACTIVE").length;
  const criticalSnagStores = stores.filter((s) => s.criticalSnags > 0);
  const underConstructionStores = stores.filter((s) => s.status === "UNDER_CONSTRUCTION" && s.varianceDays !== 0);
  const avgVarianceNumber =
    underConstructionStores.length > 0
      ? underConstructionStores.reduce((sum, s) => sum + s.varianceDays, 0) / underConstructionStores.length
      : 0;
  const avgVariance = avgVarianceNumber.toFixed(1);
  const handoverReady = stores.filter((s) => s.status === "HANDOVER_READY").length;

  const bucketCounts = BUCKET_ORDER.map((bucket) => ({
    bucket,
    count: stores.filter((s) => getStatusBucket(s.status) === bucket).length,
  }));
  const total = stores.length;

  const needsAttention = [...criticalSnagStores].sort((a, b) => b.varianceDays - a.varianceDays).slice(0, 5);

  const openingNext = stores
    .filter((s) => s.status !== "OPENED" && s.status !== "DROPPED" && s.actualProjectedDoo && daysUntil(s.actualProjectedDoo) >= 0)
    .sort((a, b) => new Date(a.actualProjectedDoo).getTime() - new Date(b.actualProjectedDoo).getTime())
    .slice(0, 3);

  const recentStores = [...stores]
    .sort((a, b) => (b._creationTime ?? 0) - (a._creationTime ?? 0))
    .slice(0, 5);

  const subtitleParts: string[] = [];
  if (activeBuild > 0) subtitleParts.push(`${activeBuild} sites in build`);
  if (criticalSnagStores.length > 0) subtitleParts.push(`${criticalSnagStores.length} need attention`);
  const nextDate = openingNext[0];
  if (nextDate) {
    const n = daysUntil(nextDate.actualProjectedDoo);
    subtitleParts.push(n === 0 ? "next opening today" : `next opening in ${n} days`);
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <PageHeader
        title={greeting}
        subtitle={subtitleParts.length > 0 ? subtitleParts.join(" · ") : "Every site, by stage."}
        actions={
          canCreate ? (
            <Button as="link" to="/dashboard/stores/new" variant="primary" icon={Plus} className="md:hidden">
              New site
            </Button>
          ) : undefined
        }
      />

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Kpi label="Active build" value={activeBuild} line="Agreement signed to under construction" to="/dashboard/stores" />
        <Kpi
          label="Critical snags"
          value={criticalSnagStores.length}
          line="Stores whose opening date has slipped"
          color="var(--late)"
          to="/dashboard/stores"
        />
        <Kpi
          label="Avg variance"
          value={`${avgVarianceNumber > 0 ? "+" : ""}${avgVariance} days`}
          line={`Across ${underConstructionStores.length} sites under construction`}
          color={avgVarianceNumber > 0 ? "var(--risk)" : "var(--ok)"}
        />
        <Kpi label="Handover ready" value={handoverReady} line="Waiting on NSO Ops sign-off" color="var(--ok)" />
      </div>

      {/* Stage summary */}
      <Card title={`${total} sites by stage`} actions={<Link to="/dashboard/stores" className="t-sm" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>Open stores list <ArrowRight aria-hidden="true" style={{ width: 14, height: 14 }} /></Link>}>
        <div
          role="img"
          aria-label={bucketCounts.map((b) => `${STATUS_BUCKET_LABELS[b.bucket]}: ${b.count}`).join(", ")}
          style={{ display: "flex", gap: 2, height: 14, borderRadius: 999, overflow: "hidden" }}
        >
          {bucketCounts
            .filter((b) => b.count > 0)
            .map((b) => (
              <span key={b.bucket} style={{ flex: b.count, background: STATUS_BUCKET_COLORS[b.bucket] }} />
            ))}
        </div>
        <ul style={{ listStyle: "none", margin: "16px 0 0", padding: 0, display: "flex", flexWrap: "wrap", gap: 8 }}>
          {bucketCounts.map((b) => (
            <li key={b.bucket} className="pill" style={{ height: 30, padding: "0 12px" }}>
              <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: "50%", background: STATUS_BUCKET_COLORS[b.bucket] }} />
              {STATUS_BUCKET_LABELS[b.bucket]}
              <span className="mono" style={{ color: "var(--ink)", fontWeight: 600 }}>
                {b.count}
              </span>
            </li>
          ))}
        </ul>
      </Card>

      {/* Attention and opening */}
      <div className="flex flex-wrap gap-4">
        <div style={{ flex: "2 1 520px", minWidth: 0 }}>
          <Card
            title="Needs attention"
            actions={<Tag tone={criticalSnagStores.length > 0 ? "late" : "ok"}>{criticalSnagStores.length}</Tag>}
            padded={false}
          >
            {needsAttention.length === 0 ? (
              <EmptyState icon={CircleCheck} title="Nothing needs attention right now" />
            ) : (
              <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
                {needsAttention.map((s) => (
                  <li key={s._id} style={{ borderTop: "1px solid var(--line)" }}>
                    <Link
                      to={`/dashboard/stores/${s._id}`}
                      className="no-underline"
                      style={{ display: "grid", gridTemplateColumns: "auto minmax(0,1fr) auto", alignItems: "center", gap: 14, padding: "12px 20px", color: "var(--ink)" }}
                    >
                      <span className="id">{s.storeId}</span>
                      <span style={{ minWidth: 0 }}>
                        <span style={{ display: "block", fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{s.name}</span>
                        <span className="t-xs muted">
                          {s.locationDetails.city} · {s.criticalSnags} critical snag{s.criticalSnags === 1 ? "" : "s"} · {s.snags} total
                        </span>
                      </span>
                      <span style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", justifyContent: "flex-end" }}>
                        <StatusChip status={s.status} />
                        <DelayTag days={s.varianceDays} />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div style={{ flex: "1 1 300px", minWidth: 0 }}>
          <Card title="Opening next" padded={false}>
            {openingNext.length === 0 ? (
              <EmptyState icon={LayoutDashboard} title="No upcoming openings with a date" />
            ) : (
              <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
                {openingNext.map((s) => (
                  <li key={s._id} style={{ borderTop: "1px solid var(--line)", padding: "14px 20px", display: "flex", alignItems: "center", gap: 14 }}>
                    <Countdown date={s.actualProjectedDoo} size="md" tone={delayTone(s.varianceDays)} />
                    <div style={{ minWidth: 0 }}>
                      <Link to={`/dashboard/stores/${s._id}`} style={{ color: "var(--ink)", fontWeight: 600, display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} className="no-underline">
                        {s.name}
                      </Link>
                      <span className="t-xs muted">
                        {formatIST(s.actualProjectedDoo, "dd MMM")} · {delayWords(s.varianceDays)}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>

      {/* Recent stores (desktop). On mobile the two cards above replace it. */}
      <div className="hidden md:block">
        <Card
          title="Recently added"
          padded={false}
          actions={
            <Link to="/dashboard/stores" className="t-sm" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
              View all stores <ArrowRight aria-hidden="true" style={{ width: 14, height: 14 }} />
            </Link>
          }
        >
          <div className="tbl-box">
            <table className="tbl">
              <thead>
                <tr>
                  <th scope="col">Store ID</th>
                  <th scope="col">Name</th>
                  <th scope="col">City</th>
                  <th scope="col">Status</th>
                  <th scope="col">Target</th>
                  <th scope="col">Projected</th>
                  <th scope="col">Variance</th>
                </tr>
              </thead>
              <tbody>
                {recentStores.map((store) => (
                  <tr key={store._id}>
                    <td>
                      <span className="id">{store.storeId}</span>
                    </td>
                    <th scope="row" style={{ textAlign: "left", fontWeight: 400, background: "none" }}>
                      <Link to={`/dashboard/stores/${store._id}`} className="row-link">
                        {store.name}
                      </Link>
                    </th>
                    <td>{store.locationDetails.city}</td>
                    <td>
                      <StatusChip status={store.status} />
                    </td>
                    <td className="num">{formatIST(store.targetDoo, "dd MMM yyyy")}</td>
                    <td className="num">{formatIST(store.actualProjectedDoo, "dd MMM yyyy")}</td>
                    <td>
                      <DelayTag days={store.varianceDays} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}
