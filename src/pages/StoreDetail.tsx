import { useState } from "react";
import { useParams } from "react-router-dom";
import { useQuery } from "convex/react";
import { FileText, Lock, MapPin, Pencil, Store as StoreIcon } from "lucide-react";
import { api } from "../../convex/_generated/api";
import type { Doc, Id } from "../../convex/_generated/dataModel";
import { useAuth } from "../lib/auth-context";
import { DEPT_ORDER, daysDiff, formatDepartment, formatIST } from "../lib/utils";
import TaskWorkstream from "../components/TaskWorkstream";
import SnagLedger from "../components/SnagLedger";
import { Banner } from "../components/ui/Banner";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { Countdown } from "../components/ui/Countdown";
import { EmptyState } from "../components/ui/EmptyState";
import { ProgressBar } from "../components/ui/ProgressBar";
import { Segmented } from "../components/ui/Segmented";
import { StageStepper } from "../components/ui/StageStepper";
import { StatusChip } from "../components/ui/StatusChip";
import { Tabs } from "../components/ui/Tabs";
import { Tag } from "../components/ui/Tag";
import { PageSkeleton } from "../components/ui/PageSkeleton";

type TabKey = "overview" | "tasks" | "ledger";

export default function StoreDetail() {
  const { storeId } = useParams<{ storeId: string }>();
  const { user, token } = useAuth();
  const [tab, setTab] = useState<TabKey>("overview");
  const canEditSite = user?.department === "Admin" || user?.department === "BD";

  const store = useQuery(
    api.stores.getStore,
    storeId && token ? { token, storeId: storeId as Id<"stores"> } : "skip"
  );
  const storeTasks = useQuery(
    api.tasks.getStoreTasks,
    storeId && token ? { token, storeId: storeId as Id<"stores"> } : "skip"
  );
  const history = useQuery(
    api.tasks.getStoreHistory,
    storeId && token ? { token, storeId: storeId as Id<"stores"> } : "skip"
  );

  if (store === undefined || storeTasks === undefined) {
    return <PageSkeleton variant="detail" />;
  }

  if (store === null) {
    return (
      <Card>
        <EmptyState
          icon={StoreIcon}
          title="Store not found"
          body="It may have been deleted."
          action={
            <Button as="link" to="/dashboard/stores" variant="secondary">
              Back to stores
            </Button>
          }
        />
      </Card>
    );
  }

  const isLocked = store.status === "OPENED" || store.status === "DROPPED";
  const variance = daysDiff(store.actualProjectedDoo, store.targetDoo);

  const deptGroups: Record<string, Doc<"tasks">[]> = {};
  for (const t of storeTasks) {
    if (!deptGroups[t.department]) deptGroups[t.department] = [];
    deptGroups[t.department].push(t);
  }
  const departmentCount = Object.keys(deptGroups).length;
  const tabOptions: { key: TabKey; label: string; count?: number }[] = [
    { key: "overview", label: "Overview", count: departmentCount },
    { key: "tasks", label: "Department tasks", count: storeTasks.length },
    { key: "ledger", label: "Snag log", count: history?.length },
  ];

  const varianceColor = variance > 0 ? "#F97066" : variance < 0 ? "#47CD89" : "#FFFFFF";

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      {store.status === "OPENED" && (
        <Banner tone="info" icon={Lock}>
          Opened {formatIST(store.actualProjectedDoo, "dd MMM yyyy")}. This store is locked. Tasks, dates and details are read-only.
        </Banner>
      )}
      {store.status === "DROPPED" && (
        <div className="banner" style={{ background: "var(--st-drop-soft)", color: "var(--ink)" }}>
          <Lock aria-hidden="true" />
          <div>
            Dropped {store.droppedDate ? formatIST(store.droppedDate, "dd MMM yyyy") : ""}
            {store.droppedReason ? <> · &ldquo;{store.droppedReason}&rdquo;</> : null}. This store is locked.
          </div>
        </div>
      )}

      {/* Hero row */}
      <div className="flex flex-wrap gap-4">
        <Card style={{ flex: "2 1 560px", minWidth: 0 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <span className="id">{store.storeId}</span>
              <StatusChip status={store.status} />
              {store.criticalSnags > 0 && <Tag tone="late">{store.criticalSnags} critical snag{store.criticalSnags === 1 ? "" : "s"}</Tag>}
            </div>
            <h1 style={{ fontFamily: "var(--font-display)", fontSize: 32, lineHeight: "38px", fontWeight: 700, letterSpacing: "-0.02em", margin: 0 }}>
              {store.name}
            </h1>
            <p className="t-body soft" style={{ margin: 0, display: "flex", gap: 6, alignItems: "flex-start" }}>
              <MapPin aria-hidden="true" style={{ width: 16, height: 16, marginTop: 2, flex: "none" }} />
              <span>
                {store.locationDetails.address}, {store.locationDetails.city}, {store.locationDetails.state} – {store.locationDetails.pincode}
              </span>
            </p>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              {store.nsoDocketUrl ? (
                <a
                  href={store.nsoDocketUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-secondary"
                >
                  <FileText aria-hidden="true" />
                  NSO docket (PDF)
                </a>
              ) : (
                <span className="t-sm muted" style={{ display: "inline-flex", alignItems: "center", gap: 6, alignSelf: "center" }}>
                  <FileText aria-hidden="true" style={{ width: 16, height: 16 }} />
                  No NSO docket uploaded
                </span>
              )}
              {canEditSite && !isLocked && (
                <Button as="link" to={`/dashboard/stores/${store._id}/edit`} variant="primary" icon={Pencil}>
                  Edit site
                </Button>
              )}
            </div>
          </div>
        </Card>

        <div
          style={{
            flex: "1 1 320px",
            minWidth: 0,
            background: "#1A1512",
            color: "#FFFFFF",
            borderRadius: 12,
            border: "1px solid #2E2621",
            padding: 24,
            display: "flex",
            flexDirection: "column",
            gap: 14,
          }}
        >
          <div className="t-over" style={{ color: "#C9BDB2" }}>Projected opening</div>
          <Countdown date={store.actualProjectedDoo} size="xl" tone="inverse" />
          <div className="mono t-sm" style={{ color: "#C9BDB2" }}>{formatIST(store.actualProjectedDoo, "dd MMM yyyy")}</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0,1fr))", gap: 12, borderTop: "1px solid #2E2621", paddingTop: 14 }}>
            <div>
              <div className="t-over" style={{ color: "#9C8F84" }}>Target</div>
              <div className="mono t-sm" style={{ marginTop: 4 }}>{formatIST(store.targetDoo, "dd MMM yyyy")}</div>
            </div>
            <div>
              <div className="t-over" style={{ color: "#9C8F84" }}>Variance</div>
              <div className="mono t-sm" style={{ marginTop: 4, color: varianceColor, fontWeight: 600 }}>
                {variance > 0 ? `+${variance} days` : variance < 0 ? `\u2212${Math.abs(variance)} days` : "On time"}
              </div>
            </div>
            <div>
              <div className="t-over" style={{ color: "#9C8F84" }}>Tasks</div>
              <div className="mono t-sm" style={{ marginTop: 4 }}>{store.completedTasks} / {store.totalTasks}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Lifecycle */}
      <Card title="Lifecycle">
        <StageStepper status={store.status} />
      </Card>

      {/* Tabs */}
      <div>
        <div className="hidden md:block">
          <Tabs
            label="Store sections"
            tabs={tabOptions.map((t) => ({ key: t.key, label: t.label, count: t.count }))}
            value={tab}
            onChange={(k) => setTab(k as TabKey)}
          />
        </div>
        <div className="md:hidden [&_.seg]:flex [&_.seg]:w-full [&_.seg_button]:flex-1">
          <Segmented
            label="Store sections"
            options={tabOptions.map((t) => ({ value: t.key, label: t.label }))}
            value={tab}
            onChange={setTab}
          />
        </div>
      </div>

      {tab === "overview" && <OverviewTab deptGroups={deptGroups} />}
      {tab === "tasks" && (
        <TaskWorkstream
          storeId={store._id}
          storeTasks={storeTasks}
          storeStatus={store.status}
          targetDoo={store.targetDoo}
          projectedDoo={store.actualProjectedDoo}
        />
      )}
      {tab === "ledger" && <SnagLedger history={history} />}

    </div>
  );
}

function OverviewTab({ deptGroups }: { deptGroups: Record<string, Doc<"tasks">[]> }) {
  const depts = DEPT_ORDER.filter((d) => deptGroups[d]?.length);
  if (depts.length === 0) {
    return (
      <Card padded={false}>
        <EmptyState icon={StoreIcon} title="No tasks yet" body="Department tasks are created when BD signs the agreement." />
      </Card>
    );
  }
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 12 }}>
      {depts.map((dept) => {
        const tasks = deptGroups[dept];
        const done = tasks.filter((t) => t.isCompleted).length;
        const lateCount = tasks.filter((t) => new Date(t.currentClosureDate) > new Date(t.statutoryDeadline)).length;
        const late = lateCount > 0;
        const open = tasks.filter((t) => !t.isCompleted).map((t) => t.currentClosureDate).sort();
        const pct = Math.round((done / tasks.length) * 100);
        return (
          <Card key={dept}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
              <h3 className="t-h3">{formatDepartment(dept)}</h3>
              {late ? (
                <Tag tone="late">{lateCount} late</Tag>
              ) : done === tasks.length ? (
                <Tag tone="ok">Done</Tag>
              ) : (
                <Tag tone="neutral">On track</Tag>
              )}
            </div>
            <div style={{ marginTop: 14 }}>
              <ProgressBar value={pct} tone={late ? "late" : done === tasks.length ? "ok" : "default"} label={`${formatDepartment(dept)} tasks done`} />
            </div>
            <p className="t-sm muted" style={{ margin: "10px 0 0" }}>
              {done} of {tasks.length} done
              {open[0] ? ` · next due ${formatIST(open[0], "dd MMM")}` : ""}
            </p>
          </Card>
        );
      })}
    </div>
  );
}

