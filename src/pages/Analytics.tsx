import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { useAuth } from "../lib/auth-context";
import { AlertTriangle, Activity, Award, Clock } from "lucide-react";
import { getStatusBucket, STATUS_BUCKET_LABELS, STATUS_BUCKET_COLORS, type StatusBucket } from "../lib/utils";

const BUCKET_ORDER: StatusBucket[] = ["PIPELINE", "ACTIVE", "HANDOVER_READY", "OPENED", "DROPPED"];
const DONUT_CIRCUMFERENCE = 251.2; // 2 * PI * r(40)

export default function Analytics() {
  const { token } = useAuth();
  const stores = useQuery(api.stores.listStores, token ? { token } : "skip");

  if (stores === undefined) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const totalStores = stores.length;

  const bucketCounts: Record<StatusBucket, number> = {
    PIPELINE: 0,
    ACTIVE: 0,
    HANDOVER_READY: 0,
    OPENED: 0,
    DROPPED: 0,
  };
  for (const s of stores) {
    bucketCounts[getStatusBucket(s.status)]++;
  }

  const openedStores = bucketCounts.OPENED;
  const activeStores = bucketCounts.ACTIVE;

  const totalSnags = stores.reduce((sum, s) => sum + s.snags, 0);
  const criticalSnags = stores.reduce((sum, s) => sum + s.criticalSnags, 0);

  // Compute average variance across sites actively under construction
  const underConstruction = stores.filter((s) => s.status === "UNDER_CONSTRUCTION" && s.varianceDays > 0);
  const avgDelay =
    underConstruction.length > 0
      ? Math.round(underConstruction.reduce((sum, s) => sum + s.varianceDays, 0) / underConstruction.length)
      : 0;

  return (
    <div>
      {/* Page Header */}
      <div className="mb-8 animate-in">
        <h1
          className="text-2xl font-bold text-white mb-1"
          style={{ fontFamily: "var(--font-display)" }}
        >
          NSO Analytics Engine
        </h1>
        <p className="text-sm text-gray-500">
          Executive performance summary, department cycle times, and risk analytics.
        </p>
      </div>

      {/* KPI Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <div className="glass-card p-5 animate-in animate-in-delay-1">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[10px] text-indigo-400 font-bold uppercase tracking-wider">NSO Velocity</span>
            <Activity className="w-4 h-4 text-indigo-400" />
          </div>
          <p className="text-3xl font-bold text-white" style={{ fontFamily: "var(--font-display)" }}>
            {totalStores} <span className="text-xs text-gray-500 font-normal">Active Sites</span>
          </p>
          <div className="text-[10px] text-gray-600 mt-2 flex gap-2">
            <span>{openedStores} Opened</span>
            <span>•</span>
            <span>{activeStores} Active Build</span>
          </div>
        </div>

        <div className="glass-card p-5 animate-in animate-in-delay-2">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[10px] text-red-400 font-bold uppercase tracking-wider">Slippages & Snags</span>
            <AlertTriangle className="w-4 h-4 text-red-400" />
          </div>
          <p className="text-3xl font-bold text-red-400" style={{ fontFamily: "var(--font-display)" }}>
            {totalSnags} <span className="text-xs text-gray-500 font-normal">Total Snags</span>
          </p>
          <div className="text-[10px] text-gray-600 mt-2 flex gap-2">
            <span className="text-red-400/80 font-medium">{criticalSnags} Critical (DOO Impact)</span>
          </div>
        </div>

        <div className="glass-card p-5 animate-in animate-in-delay-3">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[10px] text-amber-400 font-bold uppercase tracking-wider">Avg Variance</span>
            <Clock className="w-4 h-4 text-amber-400" />
          </div>
          <p className="text-3xl font-bold text-amber-400" style={{ fontFamily: "var(--font-display)" }}>
            +{avgDelay} <span className="text-xs text-gray-500 font-normal">Days</span>
          </p>
          <div className="text-[10px] text-gray-600 mt-2">
            Across sites under construction.
          </div>
        </div>

        <div className="glass-card p-5 animate-in animate-in-delay-4">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[10px] text-emerald-400 font-bold uppercase tracking-wider">Handover Quality</span>
            <Award className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="text-3xl font-bold text-emerald-400" style={{ fontFamily: "var(--font-display)" }}>
            {openedStores > 0 ? Math.round((openedStores / totalStores) * 100) : 0}%
          </p>
          <div className="text-[10px] text-gray-600 mt-2">
            Opening completion efficiency.
          </div>
        </div>
      </div>

      {/* Main Charts Area */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        {/* Department Performance Chart */}
        <div className="glass-card-static p-6 flex flex-col justify-between animate-in animate-in-delay-4">
          <div>
            <h2 className="text-sm font-bold text-white mb-1" style={{ fontFamily: "var(--font-display)" }}>
              Departmental Snag Frequencies
            </h2>
            <p className="text-xs text-gray-500 mb-6">Distribution of timeline slippages categorized by workflow owner.</p>
          </div>

          <DepartmentSnagMetrics />
        </div>

        {/* Store Intake Velocity Chart */}
        <div className="glass-card-static p-6 flex flex-col justify-between animate-in animate-in-delay-4">
          <div>
            <h2 className="text-sm font-bold text-white mb-1" style={{ fontFamily: "var(--font-display)" }}>
              Pipeline Status Velocity
            </h2>
            <p className="text-xs text-gray-500 mb-6">Relative distribution of site statuses across the NSO tracking lifecycle.</p>
          </div>

          {/* Custom SVG Pie/Donut Chart — dynamically built from all 5 status buckets */}
          <div className="flex flex-col sm:flex-row items-center justify-around gap-6 py-6">
            <svg viewBox="0 0 100 100" className="w-44 h-44 transform -rotate-90 select-none">
              {(() => {
                let offset = 0;
                return BUCKET_ORDER.map((bucket) => {
                  const count = bucketCounts[bucket];
                  const length = totalStores > 0 ? (count / totalStores) * DONUT_CIRCUMFERENCE : 0;
                  const segment = (
                    <circle
                      key={bucket}
                      cx="50"
                      cy="50"
                      r="40"
                      fill="transparent"
                      stroke={STATUS_BUCKET_COLORS[bucket]}
                      strokeWidth="10"
                      strokeDasharray={`${length} ${DONUT_CIRCUMFERENCE}`}
                      strokeDashoffset={`-${offset}`}
                    />
                  );
                  offset += length;
                  return segment;
                });
              })()}
              {/* Center hole for donut effect */}
              <circle cx="50" cy="50" r="30" fill="var(--color-base-900)" />
            </svg>

            {/* Donut Legend */}
            <div className="space-y-3.5 text-xs">
              {BUCKET_ORDER.map((bucket) => (
                <div key={bucket} className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full" style={{ backgroundColor: STATUS_BUCKET_COLORS[bucket] }} />
                  <span className="text-gray-400 font-medium">{STATUS_BUCKET_LABELS[bucket]}:</span>
                  <span className="text-white font-bold">{bucketCounts[bucket]}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function DepartmentSnagMetrics() {
  const { token } = useAuth();
  const metrics = useQuery(api.tasks.getDepartmentMetrics, token ? { token } : "skip");

  if (metrics === undefined) {
    return <div className="text-xs text-gray-500 py-12 text-center">Loading department metrics...</div>;
  }

  // Find max snag count to scale the bar chart
  const maxSnags = Math.max(...metrics.map((m) => m.snags), 1);

  return (
    <div className="space-y-4">
      {metrics.map((m) => {
        const percent = Math.round((m.snags / maxSnags) * 100);
        return (
          <div key={m.department} className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="font-semibold text-gray-300">{m.department}</span>
              <span className="text-gray-500 font-mono">
                {m.snags} Snags (Avg Delay: <span className={m.avgDelay > 0 ? "text-amber-400 font-bold" : "text-emerald-400"}>+{m.avgDelay}d</span>)
              </span>
            </div>
            <div className="w-full bg-white/5 h-2 rounded-full overflow-hidden flex items-center">
              <div
                className="bg-gradient-to-r from-violet-500 to-indigo-500 h-full rounded-full transition-all duration-500"
                style={{ width: `${percent}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
