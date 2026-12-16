import { useState } from "react";
import { useQuery } from "convex/react";
import { Link } from "react-router-dom";
import { Pencil, Plus, Search, Store, Table2 } from "lucide-react";
import { api } from "../../convex/_generated/api";
import { useAuth } from "../lib/auth-context";
import { formatIST, formatStatus } from "../lib/utils";
import { PageHeader } from "../components/ui/PageHeader";
import { PageSkeleton } from "../components/ui/PageSkeleton";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { EmptyState } from "../components/ui/EmptyState";
import { FilterChip } from "../components/ui/FilterChip";
import { Input } from "../components/ui/Input";
import { ProgressBar } from "../components/ui/ProgressBar";
import { StatusChip } from "../components/ui/StatusChip";
import { DelayTag, Tag } from "../components/ui/Tag";

const STATUS_FILTERS = [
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

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const canCreate = user?.department === "Admin" || user?.department === "BD";

  if (stores === undefined) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
        <PageHeader title="Stores" />
        <PageSkeleton variant="table" />
      </div>
    );
  }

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

  const countFor = (status: string) => stores.filter((s) => s.status === status).length;
  const clearFilters = () => {
    setSearch("");
    setStatusFilter("ALL");
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <PageHeader
        title="Stores"
        subtitle={
          <>
            <span className="mono">{stores.length}</span> sites · <span className="mono">{filtered.length}</span> shown
          </>
        }
        actions={
          <>
            <Button as="link" to="/dashboard/stores/bulk-edit" variant="secondary" icon={Table2}>
              Bulk edit
            </Button>
            {canCreate && (
              <Button as="link" to="/dashboard/stores/new" variant="primary" icon={Plus} id="new-store-btn">
                New site
              </Button>
            )}
          </>
        }
      />

      <Card>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ maxWidth: 420 }}>
            <Input
              id="store-search"
              type="search"
              icon={Search}
              placeholder="Search by ID, name or city"
              aria-label="Search stores"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div role="group" aria-label="Filter by status" style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <FilterChip selected={statusFilter === "ALL"} count={stores.length} onClick={() => setStatusFilter("ALL")}>
              All
            </FilterChip>
            {STATUS_FILTERS.map((s) => (
              <FilterChip key={s} selected={statusFilter === s} count={countFor(s)} onClick={() => setStatusFilter(s)}>
                {formatStatus(s)}
              </FilterChip>
            ))}
          </div>
        </div>
      </Card>

      <Card padded={false}>
        {stores.length === 0 ? (
          <EmptyState
            icon={Store}
            title="No sites yet"
            body="Sites you add will show up here."
            action={
              canCreate ? (
                <Button as="link" to="/dashboard/stores/new" variant="primary" icon={Plus}>
                  New site
                </Button>
              ) : undefined
            }
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={Search}
            title="No stores match these filters"
            body="Try another status or clear the search."
            action={
              <Button variant="secondary" onClick={clearFilters}>
                Clear filters
              </Button>
            }
          />
        ) : (
          <div className="tbl-box">
            <table className="tbl" style={{ minWidth: 1000 }}>
              <thead>
                <tr>
                  <th scope="col">Store ID</th>
                  <th scope="col">Name</th>
                  <th scope="col">Status</th>
                  <th scope="col">Target</th>
                  <th scope="col">Projected</th>
                  <th scope="col">Tasks</th>
                  <th scope="col">Snags</th>
                  <th scope="col">Variance</th>
                  {canCreate && (
                    <th scope="col">
                      <span className="sr-only">
                        Actions
                      </span>
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {filtered.map((store) => {
                  const progress = store.totalTasks > 0 ? Math.round((store.completedTasks / store.totalTasks) * 100) : 0;
                  return (
                    <tr key={store._id}>
                      <td>
                        <span className="id">{store.storeId}</span>
                      </td>
                      <th scope="row" style={{ textAlign: "left", fontWeight: 400, background: "none" }}>
                        <Link to={`/dashboard/stores/${store._id}`} className="row-link">
                          {store.name}
                        </Link>
                        <div className="t-xs muted" style={{ fontWeight: 400 }}>
                          {store.locationDetails.city}
                        </div>
                      </th>
                      <td>
                        <StatusChip status={store.status} />
                      </td>
                      <td className="num">
                        {store.targetDoo ? formatIST(store.targetDoo, "dd MMM") : "TBD"}
                      </td>
                      <td className="num">
                        {store.actualProjectedDoo ? formatIST(store.actualProjectedDoo, "dd MMM") : "TBD"}
                      </td>
                      <td>
                        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                          <ProgressBar
                            value={progress}
                            tone={store.varianceDays > 0 ? "late" : progress === 100 ? "ok" : "default"}
                            label={`${store.name} tasks done`}
                            className="w-16"
                          />
                          <span className="mono t-xs">
                            {store.completedTasks}/{store.totalTasks}
                          </span>
                        </div>
                      </td>
                      <td>
                        {store.criticalSnags > 0 ? (
                          <Tag tone="late">{store.criticalSnags} critical</Tag>
                        ) : store.snags > 0 ? (
                          <Tag tone="risk">{store.snags}</Tag>
                        ) : (
                          <Tag tone="neutral">—</Tag>
                        )}
                      </td>
                      <td>
                        <DelayTag days={store.varianceDays} />
                      </td>
                      {canCreate && (
                        <td>
                          <Link
                            to={`/dashboard/stores/${store._id}/edit`}
                            className="icon-btn"
                            aria-label={`Edit ${store.name}`}
                            title={`Edit ${store.name}`}
                          >
                            <Pencil aria-hidden="true" />
                          </Link>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
