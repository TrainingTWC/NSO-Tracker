import { useState } from "react";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../lib/auth-context";
import {
  formatIST,
  formatStatus,
  getStatusBadgeClass,
} from "../lib/utils";
import { Plus, Search, Filter, Table2 } from "lucide-react";

const STATUS_FILTERS = [
  "ALL",
  "PIPELINE",
  "LOI_SIGNED",
  "SAM_APPROVED",
  "AGREEMENT_SIGNED",
  "OPS_APPROVED",
  "UNDER_CONSTRUCTION",
  "HANDOVER_READY",
  "OPENED",
  "DROPPED",
];

export default function Stores() {
  const { user, token } = useAuth();
  const stores = useQuery(api.stores.listStores, token ? { token } : "skip");
  const navigate = useNavigate();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  if (stores === undefined) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // Filter stores
  const filtered = stores.filter((s) => {
    if (statusFilter !== "ALL" && s.status !== statusFilter) return false;
    if (search) {
      const q = search.toLowerCase();
      return (
        s.storeId.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.locationDetails.city.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const canCreate =
    user?.department === "Admin" || user?.department === "BD";

  return (
    <div>
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6 animate-in">
        <div>
          <h1
            className="text-2xl font-bold text-white mb-1"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Stores
          </h1>
          <p className="text-sm text-gray-500">
            {stores.length} total · {filtered.length} shown
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            className="btn-ghost flex items-center gap-2"
            onClick={() => navigate("/dashboard/stores/bulk-edit")}
          >
            <Table2 className="w-4 h-4" />
            Bulk Edit
          </button>
          {canCreate && (
            <button
              id="new-store-btn"
              className="btn-primary"
              onClick={() => navigate("/dashboard/stores/new")}
            >
              <Plus className="w-4 h-4" />
              New Site
            </button>
          )}
        </div>
      </div>

      {/* Filters Bar */}
      <div className="glass-card-static p-4 mb-6 flex flex-col sm:flex-row gap-3 animate-in animate-in-delay-1">
        {/* Search */}
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-600" />
          <input
            id="store-search"
            className="input-field pl-10 text-sm"
            placeholder="Search by ID, name, or city..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {/* Status Chips */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <Filter className="w-4 h-4 text-gray-600 shrink-0" />
          {STATUS_FILTERS.map((s) => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`text-xs font-medium px-3 py-1.5 rounded-full border transition-all whitespace-nowrap ${
                statusFilter === s
                  ? "bg-indigo-500/15 border-indigo-500/30 text-indigo-400"
                  : "bg-transparent border-white/8 text-gray-500 hover:border-white/15 hover:text-gray-300"
              }`}
            >
              {s === "ALL" ? "All" : formatStatus(s)}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="glass-card-static overflow-hidden animate-in animate-in-delay-2">
        {filtered.length === 0 ? (
          <div className="py-20 text-center text-sm text-gray-600">
            {stores.length === 0
              ? 'No stores created yet. Click "New Site" to get started.'
              : "No stores match your filters."}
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
                  <th>Progress</th>
                  <th>Snags</th>
                  <th>Variance</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((store) => {
                  const progress =
                    store.totalTasks > 0
                      ? Math.round(
                          (store.completedTasks / store.totalTasks) * 100
                        )
                      : 0;

                  return (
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
                          style={{
                            fontFamily: "var(--font-mono)",
                            fontSize: "0.8rem",
                          }}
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
                      <td style={{ fontFamily: "var(--font-mono)", fontSize: "0.8rem" }}>
                        {formatIST(store.targetDoo)}
                      </td>
                      <td style={{ fontFamily: "var(--font-mono)", fontSize: "0.8rem" }}>
                        {formatIST(store.actualProjectedDoo)}
                      </td>
                      <td>
                        <div className="flex items-center gap-2">
                          <div className="w-16 h-1.5 rounded-full bg-white/5 overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all duration-500"
                              style={{
                                width: `${progress}%`,
                                background:
                                  progress === 100
                                    ? "#10B981"
                                    : "linear-gradient(90deg, #6366F1, #8B5CF6)",
                              }}
                            />
                          </div>
                          <span className="text-xs text-gray-500">
                            {progress}%
                          </span>
                        </div>
                      </td>
                      <td>
                        {store.criticalSnags > 0 ? (
                          <span className="badge badge-snag">
                            {store.criticalSnags}
                          </span>
                        ) : store.snags > 0 ? (
                          <span className="badge badge-pipeline">
                            {store.snags}
                          </span>
                        ) : (
                          <span className="text-gray-600 text-xs">—</span>
                        )}
                      </td>
                      <td>
                        {store.varianceDays !== 0 ? (
                          <span
                            className={`font-semibold ${
                              store.varianceDays > 0
                                ? "text-red-400"
                                : "text-emerald-400"
                            }`}
                            style={{
                              fontFamily: "var(--font-mono)",
                              fontSize: "0.8rem",
                            }}
                          >
                            {store.varianceDays > 0 ? "+" : ""}
                            {store.varianceDays}d
                          </span>
                        ) : (
                          <span className="text-gray-600 text-xs">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

    </div>
  );
}
