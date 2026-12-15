import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { useAuth } from "../lib/auth-context";
import {
  formatIST,
  formatStatus,
  getStatusBadgeClass,
  formatDepartment,
  daysDiff,
} from "../lib/utils";
import {
  ArrowLeft,
  MapPin,
  Calendar,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileText,
  Pencil,
} from "lucide-react";
import type { Id } from "../../convex/_generated/dataModel";
import TaskWorkstream from "../components/TaskWorkstream";
import SnagLedger from "../components/SnagLedger";

export default function StoreDetail() {
  const { storeId } = useParams<{ storeId: string }>();
  const navigate = useNavigate();
  const { user, token } = useAuth();
  const [activeTab, setActiveTab] = useState("overview");
  const canEditSite = user?.department === "Admin" || user?.department === "BD";

  const store = useQuery(
    api.stores.getStore,
    storeId && token ? { token, storeId: storeId as Id<"stores"> } : "skip"
  );
  const storeTasks = useQuery(
    api.tasks.getStoreTasks,
    storeId && token ? { token, storeId: storeId as Id<"stores"> } : "skip"
  );


  if (store === undefined || storeTasks === undefined) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (store === null) {
    return (
      <div className="text-center py-20">
        <p className="text-gray-500">Store not found.</p>
        <button
          className="btn-ghost mt-4"
          onClick={() => navigate("/dashboard/stores")}
        >
          Back to Stores
        </button>
      </div>
    );
  }

  const variance = daysDiff(store.actualProjectedDoo, store.targetDoo);

  // Group tasks by department
  const deptGroups: Record<string, typeof storeTasks> = {};
  for (const t of storeTasks) {
    if (!deptGroups[t.department]) deptGroups[t.department] = [];
    deptGroups[t.department].push(t);
  }



  const tabs = [
    { key: "overview", label: "Overview" },
    { key: "workflows", label: "Department Workflows" },
    { key: "ledger", label: "Snag Audit Log" },
  ];

  return (
    <div>
      {/* Back Button */}
      <button
        className="flex items-center gap-2 text-sm text-gray-500 hover:text-white mb-6 transition-colors animate-in"
        onClick={() => navigate("/dashboard/stores")}
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Stores
      </button>

      {/* Store Header */}
      <div className="glass-card-static p-6 mb-6 animate-in animate-in-delay-1">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <span
                className="text-indigo-400 font-semibold"
                style={{ fontFamily: "var(--font-mono)", fontSize: "0.85rem" }}
              >
                {store.storeId}
              </span>
              <span className={getStatusBadgeClass(store.status)}>
                {formatStatus(store.status)}
              </span>
            </div>
            <h1
              className="text-2xl font-bold text-white mb-2"
              style={{ fontFamily: "var(--font-display)" }}
            >
              {store.name}
            </h1>
            <div className="flex items-center gap-1.5 text-sm text-gray-500">
              <MapPin className="w-3.5 h-3.5" />
              {store.locationDetails.address}, {store.locationDetails.city},{" "}
              {store.locationDetails.state} – {store.locationDetails.pincode}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {store.nsoDocketUrl ? (
              <a
                href={store.nsoDocketUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-ghost flex items-center gap-2 text-xs whitespace-nowrap"
              >
                <FileText className="w-3.5 h-3.5" />
                View NSO Docket
              </a>
            ) : (
              <span className="flex items-center gap-2 text-xs text-gray-600 italic whitespace-nowrap">
                <FileText className="w-3.5 h-3.5" />
                No NSO Docket uploaded
              </span>
            )}
            {canEditSite && (
              <button
                className="btn-primary flex items-center gap-2 text-xs whitespace-nowrap"
                onClick={() => navigate(`/dashboard/stores/${store._id}/edit`)}
              >
                <Pencil className="w-3.5 h-3.5" />
                Edit Site
              </button>
            )}
          </div>
        </div>

        {/* Key Metrics Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6 pt-6 border-t border-white/5">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-indigo-500/10">
              <Calendar className="w-4 h-4 text-indigo-400" />
            </div>
            <div>
              <p className="text-[10px] text-gray-500 uppercase tracking-wide">
                Target DOO
              </p>
              <p
                className="text-sm text-white font-medium"
                style={{ fontFamily: "var(--font-mono)" }}
              >
                {formatIST(store.targetDoo)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center"
              style={{
                background:
                  variance > 0
                    ? "rgba(239,68,68,0.1)"
                    : "rgba(16,185,129,0.1)",
              }}
            >
              <TrendingUp
                className="w-4 h-4"
                style={{
                  color: variance > 0 ? "#EF4444" : "#10B981",
                }}
              />
            </div>
            <div>
              <p className="text-[10px] text-gray-500 uppercase tracking-wide">
                Projected DOO
              </p>
              <p
                className={`text-sm font-medium ${
                  variance > 0 ? "text-red-400" : "text-emerald-400"
                }`}
                style={{ fontFamily: "var(--font-mono)" }}
              >
                {formatIST(store.actualProjectedDoo)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-amber-500/10">
              <AlertTriangle className="w-4 h-4 text-amber-400" />
            </div>
            <div>
              <p className="text-[10px] text-gray-500 uppercase tracking-wide">
                Snags
              </p>
              <p className="text-sm text-white font-medium">
                {store.snags}{" "}
                {store.criticalSnags > 0 && (
                  <span className="text-red-400 text-xs">
                    ({store.criticalSnags} critical)
                  </span>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-emerald-500/10">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            </div>
            <div>
              <p className="text-[10px] text-gray-500 uppercase tracking-wide">
                Completion
              </p>
              <p className="text-sm text-white font-medium">
                {store.completedTasks}/{store.totalTasks} tasks
              </p>
            </div>
          </div>
        </div>

        {/* Variance Bar */}
        {store.targetDoo && (
          <div className="mt-5 pt-4 border-t border-white/5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-gray-500">
                <Clock className="w-3 h-3 inline mr-1" />
                Opening Variance
              </span>
              <span
                className={`text-sm font-bold ${
                  variance > 0
                    ? "text-red-400"
                    : variance < 0
                    ? "text-emerald-400"
                    : "text-gray-400"
                }`}
                style={{ fontFamily: "var(--font-mono)" }}
              >
                {variance > 0 ? `+${variance}` : variance} days
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-white/5 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-700"
                style={{
                  width: `${Math.min(
                    100,
                    Math.max(
                      5,
                      store.totalTasks > 0
                        ? (store.completedTasks / store.totalTasks) * 100
                        : 0
                    )
                  )}%`,
                  background:
                    variance > 0
                      ? "linear-gradient(90deg, #EF4444, #F87171)"
                      : "linear-gradient(90deg, #10B981, #34D399)",
                }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="tab-bar mb-6 animate-in animate-in-delay-2">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            className={`tab-item ${activeTab === tab.key ? "active" : ""}`}
            onClick={() => setActiveTab(tab.key)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="animate-in animate-in-delay-3">
        {activeTab === "overview" && (
          <OverviewTab
            deptGroups={deptGroups}
            targetDoo={store.targetDoo}
          />
        )}
        {activeTab === "workflows" && (
          <TaskWorkstream
            storeId={store._id}
            storeTasks={storeTasks}
            storeStatus={store.status}
          />
        )}
        {activeTab === "ledger" && (
          <SnagLedger storeId={store._id} />
        )}
      </div>
    </div>
  );
}

// ─── Overview Tab ────────────────────────────────────────────────
function OverviewTab({
  deptGroups,
  targetDoo,
}: {
  deptGroups: Record<string, any[]>;
  targetDoo: string;
}) {
  const deptOrder = [
    "Legal",
    "Finance",
    "Projects",
    "SupplyChain",
    "HR",
    "Training",
    "NSO_Ops",
  ];

  return (
    <div className="space-y-3">
      {deptOrder.map((dept) => {
        const tasks = deptGroups[dept];
        if (!tasks || tasks.length === 0) return null;

        const completed = tasks.filter((t: any) => t.isCompleted).length;
        const snagged = tasks.filter(
          (t: any) =>
            targetDoo &&
            new Date(t.currentClosureDate) > new Date(targetDoo)
        );

        return (
          <div key={dept} className="glass-card-static p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-3">
                <h3 className="text-sm font-semibold text-white">
                  {formatDepartment(dept)}
                </h3>
                <span className="text-xs text-gray-600">
                  {completed}/{tasks.length} complete
                </span>
              </div>
              {snagged.length > 0 && (
                <span className="badge badge-snag text-[10px]">
                  {snagged.length} snag{snagged.length > 1 ? "s" : ""}
                </span>
              )}
            </div>

            {/* Progress bar */}
            <div className="w-full h-1.5 rounded-full bg-white/5 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${(completed / tasks.length) * 100}%`,
                  background:
                    snagged.length > 0
                      ? "linear-gradient(90deg, #EF4444, #F87171)"
                      : completed === tasks.length
                      ? "#10B981"
                      : "linear-gradient(90deg, #6366F1, #8B5CF6)",
                }}
              />
            </div>

            {/* Task list */}
            <div className="mt-3 space-y-1">
              {tasks.map((task: any) => {
                const isSnagged =
                  targetDoo &&
                  new Date(task.currentClosureDate) > new Date(targetDoo);

                return (
                  <div
                    key={task._id}
                    className="flex items-center justify-between py-1.5 px-2 rounded-lg hover:bg-white/3 transition-colors"
                  >
                    <div className="flex items-center gap-2">
                      {task.isCompleted ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      ) : isSnagged ? (
                        <AlertTriangle className="w-3.5 h-3.5 text-red-400" />
                      ) : (
                        <Clock className="w-3.5 h-3.5 text-gray-600" />
                      )}
                      <span
                        className={`text-sm ${
                          task.isCompleted
                            ? "text-gray-500 line-through"
                            : "text-gray-300"
                        }`}
                      >
                        {task.taskName}
                      </span>
                    </div>
                    <span
                      className={`text-xs ${
                        isSnagged ? "text-red-400" : "text-gray-600"
                      }`}
                      style={{ fontFamily: "var(--font-mono)" }}
                    >
                      {formatIST(task.currentClosureDate)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}

      {Object.keys(deptGroups).length === 0 && (
        <div className="glass-card-static py-16 text-center text-sm text-gray-600">
          No tasks generated yet. Sign the agreement to auto-generate
          statutory timelines.
        </div>
      )}
    </div>
  );
}
