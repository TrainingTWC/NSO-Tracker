import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { useAuth } from "../lib/auth-context";
import { formatIST, formatStatus, getStatusBadgeClass, getStatusBucket } from "../lib/utils";
import { useNavigate } from "react-router-dom";
import {
  TrendingUp,
  AlertTriangle,
  Clock,
  CheckCircle2,
  ArrowRight,
} from "lucide-react";

export default function Dashboard() {
  const { token } = useAuth();
  const stores = useQuery(api.stores.listStores, token ? { token } : "skip");
  const navigate = useNavigate();

  if (stores === undefined) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // Compute aggregate stats
  const activePipeline = stores.filter((s) => getStatusBucket(s.status) === "ACTIVE").length;

  const criticalSnagStores = stores.filter((s) => s.criticalSnags > 0).length;

  const underConstructionStores = stores.filter(
    (s) => s.status === "UNDER_CONSTRUCTION" && s.varianceDays !== 0
  );
  const avgVariance =
    underConstructionStores.length > 0
      ? (
          underConstructionStores.reduce((sum, s) => sum + s.varianceDays, 0) /
          underConstructionStores.length
        ).toFixed(1)
      : "0";

  const handoverReady = stores.filter(
    (s) => s.status === "HANDOVER_READY"
  ).length;

  const stats = [
    {
      label: "Active Pipeline",
      value: activePipeline,
      icon: TrendingUp,
      accent: "#6366F1",
      glow: "rgba(99,102,241,0.15)",
    },
    {
      label: "Critical Snags",
      value: criticalSnagStores,
      icon: AlertTriangle,
      accent: "#EF4444",
      glow: "rgba(239,68,68,0.15)",
    },
    {
      label: "Avg Variance",
      value: `${Number(avgVariance) > 0 ? "+" : ""}${avgVariance} days`,
      icon: Clock,
      accent: Number(avgVariance) > 0 ? "#F59E0B" : "#10B981",
      glow:
        Number(avgVariance) > 0
          ? "rgba(245,158,11,0.15)"
          : "rgba(16,185,129,0.15)",
    },
    {
      label: "Handover Ready",
      value: handoverReady,
      icon: CheckCircle2,
      accent: "#10B981",
      glow: "rgba(16,185,129,0.15)",
    },
  ];

  // Recent stores (latest 5)
  const recentStores = [...stores]
    .sort((a, b) => (b._creationTime ?? 0) - (a._creationTime ?? 0))
    .slice(0, 5);

  return (
    <div>
      {/* Page Header */}
      <div className="mb-8 animate-in">
        <h1
          className="text-2xl font-bold text-white mb-1"
          style={{ fontFamily: "var(--font-display)" }}
        >
          Operations Dashboard
        </h1>
        <p className="text-sm text-gray-500">
          Real-time overview of all New Store Opening pipelines.
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-8">
        {stats.map((stat, i) => (
          <div
            key={stat.label}
            className={`glass-card p-5 animate-in animate-in-delay-${i + 1}`}
            style={{
              cursor: "default",
            }}
          >
            <div className="flex items-start justify-between mb-4">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center"
                style={{
                  background: `${stat.accent}15`,
                  boxShadow: `0 0 20px ${stat.glow}`,
                }}
              >
                <stat.icon
                  className="w-5 h-5"
                  style={{ color: stat.accent }}
                />
              </div>
            </div>
            <p
              className="text-2xl font-bold text-white mb-1"
              style={{ fontFamily: "var(--font-display)" }}
            >
              {stat.value}
            </p>
            <p className="text-xs text-gray-500 uppercase tracking-wide">
              {stat.label}
            </p>
          </div>
        ))}
      </div>

      {/* Recent Stores */}
      <div className="glass-card-static animate-in animate-in-delay-4">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/5">
          <h2
            className="text-sm font-semibold text-white"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Recent Stores
          </h2>
          <button
            className="text-xs text-indigo-400 hover:text-indigo-300 flex items-center gap-1 transition-colors"
            onClick={() => navigate("/dashboard/stores")}
          >
            View all <ArrowRight className="w-3 h-3" />
          </button>
        </div>

        {recentStores.length === 0 ? (
          <div className="py-16 text-center text-sm text-gray-600">
            No stores yet. Create one from the Stores page.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Store ID</th>
                  <th>Name</th>
                  <th>City</th>
                  <th>Status</th>
                  <th>Target DOO</th>
                  <th>Projected DOO</th>
                  <th>Variance</th>
                </tr>
              </thead>
              <tbody>
                {recentStores.map((store) => (
                  <tr
                    key={store._id}
                    className="cursor-pointer"
                    onClick={() =>
                      navigate(`/dashboard/stores/${store._id}`)
                    }
                  >
                    <td>
                      <span
                        className="text-indigo-400 font-medium"
                        style={{ fontFamily: "var(--font-mono)", fontSize: "0.8rem" }}
                      >
                        {store.storeId}
                      </span>
                    </td>
                    <td className="text-white font-medium">{store.name}</td>
                    <td>{store.locationDetails.city}</td>
                    <td>
                      <span className={getStatusBadgeClass(store.status)}>
                        {formatStatus(store.status)}
                      </span>
                    </td>
                    <td
                      style={{ fontFamily: "var(--font-mono)", fontSize: "0.8rem" }}
                    >
                      {formatIST(store.targetDoo)}
                    </td>
                    <td
                      style={{ fontFamily: "var(--font-mono)", fontSize: "0.8rem" }}
                    >
                      {formatIST(store.actualProjectedDoo)}
                    </td>
                    <td>
                      {store.varianceDays !== 0 ? (
                        <span
                          className={
                            store.varianceDays > 0
                              ? "text-red-400 font-semibold"
                              : "text-emerald-400 font-semibold"
                          }
                          style={{ fontFamily: "var(--font-mono)", fontSize: "0.8rem" }}
                        >
                          {store.varianceDays > 0 ? "+" : ""}
                          {store.varianceDays}d
                        </span>
                      ) : (
                        <span className="text-gray-600 text-xs">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
