import { useState } from "react";
import { useQuery } from "convex/react";
import { Link } from "react-router-dom";
import { ChevronRight, CalendarDays } from "lucide-react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { useAuth } from "../lib/auth-context";
import { daysDiff, formatIST } from "../lib/utils";
import { PageHeader } from "../components/ui/PageHeader";
import { PageSkeleton } from "../components/ui/PageSkeleton";
import { Card } from "../components/ui/Card";
import { EmptyState } from "../components/ui/EmptyState";
import { DelayTag } from "../components/ui/Tag";

const WEEKS = 12;
const DAY_MS = 24 * 60 * 60 * 1000;

const COLS = "280px minmax(0, 1fr)";
const HATCH = "repeating-linear-gradient(45deg, var(--late) 0 4px, transparent 4px 8px)";
const GRID_LINES = "repeating-linear-gradient(to right, var(--line) 0 1px, transparent 1px 8.3333%)";

export default function GanttChart() {
  const { token } = useAuth();
  const stores = useQuery(api.stores.listStores, token ? { token } : "skip");
  const [expandedStores, setExpandedStores] = useState<Record<string, boolean>>({});

  if (stores === undefined) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
        <PageHeader title="Timeline" />
        <PageSkeleton variant="table" />
      </div>
    );
  }

  const toggleExpand = (storeId: string) => {
    setExpandedStores((prev) => ({ ...prev, [storeId]: !prev[storeId] }));
  };

  // Timeline window: 12 weeks, starting two weeks ago (today − 14 days)
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - 14);
  const endMs = startDate.getTime() + WEEKS * 7 * DAY_MS;
  const weeks = Array.from({ length: WEEKS }, (_, i) => {
    const d = new Date(startDate);
    d.setDate(d.getDate() + i * 7);
    return d;
  });
  const todayPos = getPercentagePosition(new Date().toISOString());

  function getPercentagePosition(isoDateStr: string | undefined): number {
    if (!isoDateStr) return 0;
    const dateMs = new Date(isoDateStr).getTime();
    const startMs = startDate.getTime();
    if (dateMs < startMs) return 0;
    if (dateMs > endMs) return 100;
    return ((dateMs - startMs) / (endMs - startMs)) * 100;
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <PageHeader
        title="Timeline"
        subtitle="Each site from start to projected opening. Open a row to see its department tasks."
        actions={
          <div role="group" aria-label="Legend" className="flex flex-wrap items-center gap-4 t-sm soft">
            <span className="flex items-center gap-2">
              <span aria-hidden="true" style={{ width: 16, height: 8, borderRadius: 3, background: "var(--viz-build)" }} />
              On plan
            </span>
            <span className="flex items-center gap-2">
              <span aria-hidden="true" style={{ width: 16, height: 8, borderRadius: 3, background: HATCH }} />
              Slip past target
            </span>
            <span className="flex items-center gap-2">
              <span aria-hidden="true" style={{ width: 2, height: 14, background: "var(--ink)" }} />
              Target opening
            </span>
            <span className="flex items-center gap-2">
              <span aria-hidden="true" style={{ width: 2, height: 14, background: "var(--accent)" }} />
              Today
            </span>
          </div>
        }
      />

      <Card padded={false}>
        <div style={{ overflowX: "auto" }}>
          <div style={{ minWidth: 980 }}>
            {/* Header row */}
            <div style={{ display: "grid", gridTemplateColumns: COLS, background: "var(--surface-2)", borderBottom: "1px solid var(--line)" }}>
              <div className="t-over" style={{ padding: "10px 20px" }}>Store</div>
              <div style={{ position: "relative", height: 36 }}>
                {weeks.map((w, idx) => (
                  <span
                    key={idx}
                    className="mono t-xs muted"
                    style={{ position: "absolute", top: 10, left: `${(idx / WEEKS) * 100}%`, paddingLeft: 6, whiteSpace: "nowrap" }}
                  >
                    {formatIST(w.toISOString(), "dd MMM")}
                  </span>
                ))}
              </div>
            </div>

            {stores.length === 0 ? (
              <EmptyState icon={CalendarDays} title="No sites yet" body="Sites appear here with their timeline once they're added." />
            ) : (
              stores.map((store) => {
                const isExpanded = !!expandedStores[store._id];
                const creationDateStr = store._creationTime ? new Date(store._creationTime).toISOString() : new Date().toISOString();
                const startPos = getPercentagePosition(creationDateStr);
                const targetPos = getPercentagePosition(store.targetDoo || store.actualProjectedDoo);
                const projectedPos = getPercentagePosition(store.actualProjectedDoo || store.targetDoo);
                const slips = projectedPos > targetPos;
                const barEnd = Math.min(projectedPos, targetPos);
                const isOpened = store.status === "OPENED";
                const isDropped = store.status === "DROPPED";
                const barColor = isOpened ? "var(--viz-open)" : isDropped ? "var(--viz-drop)" : "var(--viz-build)";

                return (
                  <div key={store._id} style={{ borderBottom: "1px solid var(--line)" }}>
                    <div style={{ display: "grid", gridTemplateColumns: COLS, alignItems: "stretch", minHeight: 52 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 12px 6px 8px", minWidth: 0 }}>
                        <button
                          type="button"
                          aria-expanded={isExpanded}
                          aria-label={`${isExpanded ? "Collapse" : "Expand"} ${store.name} department tasks`}
                          onClick={() => toggleExpand(store._id)}
                          style={{ width: 32, height: 32, flex: "none", display: "inline-flex", alignItems: "center", justifyContent: "center", border: 0, borderRadius: 8, background: "transparent", color: "var(--ink-2)", cursor: "pointer" }}
                        >
                          <ChevronRight aria-hidden="true" style={{ width: 16, height: 16, transform: isExpanded ? "rotate(90deg)" : undefined, transition: "transform .15s" }} />
                        </button>
                        <div style={{ minWidth: 0 }}>
                          <Link to={`/dashboard/stores/${store._id}`} className="mono t-xs no-underline" style={{ display: "block", color: "var(--ink-2)", fontWeight: 600 }}>
                            {store.storeId}
                          </Link>
                          <span style={{ display: "block", fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{store.name}</span>
                        </div>
                      </div>

                      <div style={{ position: "relative", background: `${GRID_LINES}` }}>
                        {/* Today line */}
                        <span aria-hidden="true" style={{ position: "absolute", top: 0, bottom: 0, left: `${todayPos}%`, width: 2, background: "var(--accent)", zIndex: 2 }} />
                        {/* Bar up to the earlier of target and projected */}
                        <div
                          style={{
                            position: "absolute",
                            top: "50%",
                            transform: "translateY(-50%)",
                            left: `${startPos}%`,
                            width: `max(${Math.max(barEnd - startPos, 0.5)}%, 6px)`,
                            height: 20,
                            borderRadius: 6,
                            background: barColor,
                          }}
                          title={`${store.name}: ${store.status}`}
                        >
                        </div>
                        {/* Slip past target */}
                        {slips && (
                          <div
                            aria-label="Slip past target"
                            style={{
                              position: "absolute",
                              top: "50%",
                              transform: "translateY(-50%)",
                              left: `${targetPos}%`,
                              width: `${projectedPos - targetPos}%`,
                              height: 20,
                              background: HATCH,
                              borderRadius: "0 6px 6px 0",
                            }}
                          />
                        )}
                        {/* Target marker */}
                        <span aria-hidden="true" style={{ position: "absolute", top: 8, bottom: 8, left: `${targetPos}%`, width: 2, background: "var(--ink)", zIndex: 1 }} />
                        {/* Delay tag after the bar end */}
                        {store.varianceDays !== 0 && (
                          <span style={{ position: "absolute", top: "50%", transform: "translateY(-50%)", left: `min(${Math.max(projectedPos, 0)}%, calc(100% - 96px))`, marginLeft: 6 }}>
                            <DelayTag days={store.varianceDays} />
                          </span>
                        )}
                      </div>
                    </div>

                    {isExpanded && (
                      <StoreGanttTasks
                        storeId={store._id}
                        creationDate={creationDateStr}
                        targetDoo={store.targetDoo}
                        getPercentagePosition={getPercentagePosition}
                      />
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </Card>
    </div>
  );
}

interface TasksProps {
  storeId: string;
  creationDate: string;
  targetDoo: string;
  getPercentagePosition: (date: string | undefined) => number;
}

function StoreGanttTasks({ storeId, creationDate, getPercentagePosition }: TasksProps) {
  const { token } = useAuth();
  const tasks = useQuery(api.tasks.getStoreTasks, token ? { token, storeId: storeId as Id<"stores"> } : "skip");

  const message = (text: string) => (
    <div style={{ display: "grid", gridTemplateColumns: COLS, background: "var(--surface-2)", minHeight: 40, alignItems: "center" }}>
      <div className="t-sm muted" style={{ padding: "0 20px 0 52px" }}>{text}</div>
      <div />
    </div>
  );

  if (tasks === undefined) return message("Loading department tasks…");
  if (tasks.length === 0) return message("No tasks yet (agreement not signed)");

  const startPos = getPercentagePosition(creationDate);
  return (
    <div style={{ background: "var(--surface-2)", borderTop: "1px solid var(--line)" }}>
      {tasks.map((task) => {
        const closurePos = getPercentagePosition(task.currentClosureDate);
        const barWidth = Math.max(closurePos - startPos, 1.5);
        const delay = daysDiff(task.currentClosureDate, task.statutoryDeadline);
        const late = delay > 0;
        const color = task.isCompleted ? "var(--ok)" : late ? "var(--late)" : "var(--line-2)";
        const label = task.isCompleted
          ? `Done ${formatIST(task.currentClosureDate, "dd MMM")}`
          : late
            ? `${formatIST(task.currentClosureDate, "dd MMM")} · +${delay}d`
            : formatIST(task.currentClosureDate, "dd MMM");
        return (
          <div key={task._id} style={{ display: "grid", gridTemplateColumns: COLS, minHeight: 40, alignItems: "center", borderTop: "1px solid var(--line)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "0 20px 0 52px", minWidth: 0 }}>
              <span className="t-sm" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{task.taskName}</span>
              <span className="pill" style={{ height: 20, fontSize: 11, flex: "none" }}>
                {task.department}
              </span>
            </div>
            <div style={{ position: "relative", height: 40 }}>
              <div style={{ position: "absolute", top: 16, left: `${startPos}%`, width: `${barWidth}%`, height: 8, borderRadius: 999, background: color }} />
              <span className="t-xs" style={{ position: "absolute", top: 11, left: `min(${closurePos}%, calc(100% - 140px))`, marginLeft: 8, whiteSpace: "nowrap", color: late && !task.isCompleted ? "var(--late)" : "var(--ink-2)", fontFamily: "var(--font-mono)" }}>
                {label}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
