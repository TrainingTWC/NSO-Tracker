import { useState } from "react";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { useAuth } from "../lib/auth-context";
import { formatStatus } from "../lib/utils";
import { useNavigate } from "react-router-dom";
import { ChevronDown, ChevronRight, AlertCircle, Clock } from "lucide-react";

export default function GanttChart() {
  const { token } = useAuth();
  const stores = useQuery(api.stores.listStores, token ? { token } : "skip");
  const navigate = useNavigate();
  const [expandedStores, setExpandedStores] = useState<Record<string, boolean>>({});
  // Wait! api.tasks.getStoreTasks requires storeId. If we don't have storeId, we can't query all at once.
  // Wait, does stores list already give us store details?
  // Let's see: we can query tasks for each expanded store dynamically, or query all stores, and when a store is expanded, we render a small sub-component that queries the tasks for that store!
  // Yes! Creating a sub-component `<StoreGanttRows storeId={storeId} />` that queries `api.tasks.getStoreTasks` is extremely clean, performance-optimized, and avoids fetching tasks for unexpanded stores!
  // Let's design it that way.

  if (stores === undefined) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const toggleExpand = (storeId: string) => {
    setExpandedStores((prev) => ({ ...prev, [storeId]: !prev[storeId] }));
  };

  // Generate Gantt X-axis dates (e.g. 12 weeks from today or first store date)
  // Let's build a timeline scale.
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - 14); // Start 2 weeks ago
  const weeks = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(startDate);
    d.setDate(d.getDate() + i * 7);
    return d;
  });

  const getPercentagePosition = (isoDateStr: string | undefined) => {
    if (!isoDateStr) return 0;
    const date = new Date(isoDateStr);
    const startMs = startDate.getTime();
    const endMs = startDate.getTime() + 12 * 7 * 24 * 60 * 60 * 1000;
    const dateMs = date.getTime();
    if (dateMs < startMs) return 0;
    if (dateMs > endMs) return 100;
    return ((dateMs - startMs) / (endMs - startMs)) * 100;
  };

  return (
    <div>
      {/* Page Header */}
      <div className="mb-8 animate-in">
        <h1
          className="text-2xl font-bold text-white mb-1"
          style={{ fontFamily: "var(--font-display)" }}
        >
          NSO Schedule Gantt Chart
        </h1>
        <p className="text-sm text-gray-500">
          Linear timeline progression of store lifecycles and milestone closures.
        </p>
      </div>

      {/* Gantt View Wrap */}
      <div className="glass-card-static overflow-x-auto animate-in animate-in-delay-1">
        <div className="min-w-[900px] p-6">
          {/* Header Grid */}
          <div className="grid grid-cols-12 border-b border-white/5 pb-4 mb-4 font-semibold text-xs text-gray-500">
            <div className="col-span-3">Store Pipeline / Milestones</div>
            <div className="col-span-9 relative h-6 flex justify-between px-2">
              {/* Timeline markers */}
              {weeks.map((w, idx) => (
                <span
                  key={idx}
                  className="text-[10px] font-mono whitespace-nowrap absolute"
                  style={{ left: `${(idx / weeks.length) * 100}%` }}
                >
                  {w.toLocaleDateString("en-IN", { month: "short", day: "numeric" })}
                </span>
              ))}
            </div>
          </div>

          {/* Gantt Rows */}
          {stores.length === 0 ? (
            <div className="py-16 text-center text-sm text-gray-600">
              No store timelines available.
            </div>
          ) : (
            <div className="space-y-4">
              {stores.map((store) => {
                const isExpanded = !!expandedStores[store._id];
                const creationDateStr = store._creationTime
                  ? new Date(store._creationTime).toISOString()
                  : new Date().toISOString();
                
                const startPos = getPercentagePosition(creationDateStr);
                const projectedPos = getPercentagePosition(store.actualProjectedDoo || store.targetDoo);
                
                // Ensure a minimum bar width
                const barWidth = Math.max(projectedPos - startPos, 4);

                return (
                  <div key={store._id} className="border-b border-white/5 pb-3 last:border-0 last:pb-0">
                    {/* Parent Store Row */}
                    <div className="grid grid-cols-12 items-center py-2 hover:bg-white/2 cursor-pointer" onClick={() => toggleExpand(store._id)}>
                      <div className="col-span-3 flex items-center gap-2">
                        {isExpanded ? (
                          <ChevronDown className="w-4 h-4 text-gray-500 shrink-0" />
                        ) : (
                          <ChevronRight className="w-4 h-4 text-gray-500 shrink-0" />
                        )}
                        <div>
                          <span
                            className="text-xs text-indigo-400 font-mono block cursor-pointer"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate(`/dashboard/stores/${store._id}`);
                            }}
                          >
                            {store.storeId}
                          </span>
                          <span className="text-sm font-semibold text-white truncate block max-w-[160px]">
                            {store.name}
                          </span>
                        </div>
                      </div>

                      {/* Store Timeline Bar */}
                      <div className="col-span-9 relative h-8 bg-white/2 rounded-lg flex items-center">
                        <div
                          className="absolute h-4 rounded-md flex items-center justify-between px-2 text-[10px] font-bold text-white shadow-sm overflow-hidden"
                          style={{
                            left: `${startPos}%`,
                            width: `${barWidth}%`,
                            background:
                              store.status === "OPENED"
                                ? "linear-gradient(90deg, #10B981, #38BDF8)"
                                : store.status === "DROPPED"
                                ? "linear-gradient(90deg, #64748B, #475569)"
                                : store.varianceDays > 0
                                ? "linear-gradient(90deg, #F59E0B, #EF4444)"
                                : "linear-gradient(90deg, #6366F1, #8B5CF6)",
                          }}
                        >
                          <span className="truncate">{formatStatus(store.status)}</span>
                          {store.varianceDays > 0 && (
                            <span className="flex items-center gap-0.5 shrink-0 bg-black/30 px-1 rounded font-mono text-[9px] text-red-200">
                              <AlertCircle className="w-2.5 h-2.5" />
                              +{store.varianceDays}d
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Sub-milestones (Expanded Tasks) */}
                    {isExpanded && (
                      <div className="mt-2 animate-in">
                        <StoreGanttTasks
                          storeId={store._id}
                          creationDate={creationDateStr}
                          getPercentagePosition={getPercentagePosition}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface TasksProps {
  storeId: string;
  creationDate: string;
  getPercentagePosition: (date: string) => number;
}

function StoreGanttTasks({ storeId, creationDate, getPercentagePosition }: TasksProps) {
  const { token } = useAuth();
  const tasks = useQuery(
    api.tasks.getStoreTasks,
    token ? { token, storeId: storeId as any } : "skip"
  );

  if (tasks === undefined) {
    return (
      <div className="grid grid-cols-12 items-center py-2">
        <div className="col-span-3 pl-8 text-xs text-gray-600">Loading department tasks...</div>
      </div>
    );
  }

  if (tasks.length === 0) {
    return (
      <div className="grid grid-cols-12 items-center py-2">
        <div className="col-span-3 pl-8 text-xs text-gray-600">No tasks generated yet (SAM unlocked).</div>
      </div>
    );
  }

  return (
    <div className="space-y-1.5 pl-6 border-l border-white/5 ml-4">
      {tasks.map((task) => {
        const startPos = getPercentagePosition(creationDate);
        const deadlinePos = getPercentagePosition(task.currentClosureDate);
        const barWidth = Math.max(deadlinePos - startPos, 2);

        // Highlight delayed snag tasks in red/orange
        const isDelayed = new Date(task.currentClosureDate) > new Date(task.statutoryDeadline);

        return (
          <div key={task._id} className="grid grid-cols-12 items-center py-1 hover:bg-white/1">
            <div className="col-span-3 flex items-center justify-between pr-4">
              <span className="text-[11px] text-gray-400 font-medium truncate">
                {task.taskName}
              </span>
              <span className="text-[9px] text-indigo-400/80 bg-indigo-500/10 px-1.5 py-0.5 rounded font-medium border border-indigo-500/10">
                {task.department}
              </span>
            </div>

            <div className="col-span-9 relative h-6 bg-white/1 rounded flex items-center">
              {/* Task duration segment */}
              <div
                className={`absolute h-2.5 rounded-full transition-all duration-300 ${
                  task.isCompleted
                    ? "bg-emerald-500/70"
                    : isDelayed
                    ? "bg-red-500/70 shadow-[0_0_8px_rgba(239,68,68,0.3)]"
                    : "bg-indigo-500/50"
                }`}
                style={{
                  left: `${startPos}%`,
                  width: `${barWidth}%`,
                }}
                title={`Task: ${task.taskName} | Closure: ${new Date(
                  task.currentClosureDate
                ).toLocaleDateString("en-IN")}`}
              />

              {/* Status node */}
              <span
                className="absolute text-[9px] font-mono text-gray-600"
                style={{ left: `${Math.max(deadlinePos + 1, 2)}%` }}
              >
                {task.isCompleted ? (
                  <span className="text-emerald-400 font-semibold">Done</span>
                ) : isDelayed ? (
                  <span className="text-red-400 font-semibold flex items-center gap-0.5">
                    <Clock className="w-2.5 h-2.5" /> Delay
                  </span>
                ) : (
                  <span>Pending</span>
                )}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
