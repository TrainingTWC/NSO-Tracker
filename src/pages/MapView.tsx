import { useState } from "react";
import { useQuery } from "convex/react";
import { MapPin, Search } from "lucide-react";
import { api } from "../../convex/_generated/api";
import { useAuth } from "../lib/auth-context";
import { formatIST, formatStatus, getStatusPhase, STATUS_BUCKET_LABELS, getStatusBucket, STATUS_BUCKET_COLORS, type StatusBucket } from "../lib/utils";
import IndiaMap, { type MapPin as SitePin } from "../components/IndiaMap";
import { locate } from "../lib/indiaCities";
import { PageHeader } from "../components/ui/PageHeader";
import { PageSkeleton } from "../components/ui/PageSkeleton";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { EmptyState } from "../components/ui/EmptyState";
import { Input, Select } from "../components/ui/Input";
import { ProgressBar } from "../components/ui/ProgressBar";
import { StatusChip } from "../components/ui/StatusChip";
import { Tag } from "../components/ui/Tag";



const STATUS_OPTIONS = [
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

// Pin colour follows the lifecycle phase (same tokens as the chips).
const PHASE_VAR: Record<string, string> = {
  deal: "var(--viz-deal)",
  build: "var(--viz-build)",
  ready: "var(--viz-ready)",
  open: "var(--viz-open)",
  drop: "var(--viz-drop)",
};

export default function MapView() {
  const { token } = useAuth();
  const stores = useQuery(api.stores.listStores, token ? { token } : "skip");
  const [search, setSearch] = useState("");
  const [selectedStoreId, setSelectedStoreId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  if (stores === undefined) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
        <PageHeader title="Map" />
        <PageSkeleton variant="detail" />
      </div>
    );
  }

  // Place each store by its city (fallback: middle of its state; else not placed).
  const pins = stores.map((s) => {
    const at = locate(s.locationDetails.city, s.locationDetails.state);
    return {
      id: s._id,
      name: s.name,
      city: s.locationDetails.city,
      status: s.status,
      at,
    };
  });
  const unplaced = pins.filter((p) => !p.at);

  const query = search.toLowerCase();
  const filteredPins = pins.filter((p) => {
    const matchesSearch = p.name.toLowerCase().includes(query) || p.city.toLowerCase().includes(query);
    const matchesFilter = statusFilter === "ALL" || p.status === statusFilter;
    return matchesSearch && matchesFilter;
  });

  const activeId = filteredPins.some((p) => p.id === selectedStoreId) ? selectedStoreId : (filteredPins[0]?.id ?? null);
  const selectedStore = stores.find((s) => s._id === activeId);
  const mapPins: SitePin[] = filteredPins.flatMap((pin) =>
    pin.at
      ? [
          {
            id: pin.id,
            label: `${pin.name}, ${pin.city}, ${formatStatus(pin.status)}${pin.at.precision === "state" ? " (approximate location)" : ""}`,
            x: pin.at.x,
            y: pin.at.y,
            color: PHASE_VAR[getStatusPhase(pin.status)] ?? "var(--viz-drop)",
            approx: pin.at.precision === "state",
          },
        ]
      : [],
  );
  const withStores = new Set(pins.flatMap((pin) => (pin.at?.stateName ? [pin.at.stateName] : [])));
  const approxCount = filteredPins.filter((pin) => pin.at?.precision === "state").length;
  const legendBuckets = Object.entries(STATUS_BUCKET_LABELS) as [StatusBucket, string][];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <PageHeader
        title="Map"
        subtitle="Where every site is, coloured by stage"
        actions={
          <>
            <div style={{ width: 240 }}>
              <Input
                id="map-search"
                type="search"
                icon={Search}
                aria-label="Search stores or cities"
                placeholder="Search stores or cities"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div style={{ width: 200 }}>
              <Select id="map-status-filter" aria-label="Filter by status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="ALL">All statuses</option>
                {STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {formatStatus(s)}
                  </option>
                ))}
              </Select>
            </div>
          </>
        }
      />

      <div className="flex flex-wrap gap-6 items-start">
        {/* Map card */}
        <div style={{ flex: "3 1 480px", minWidth: 0 }}>
          <Card>
            <div role="group" aria-label="Stage legend" style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 16 }}>
              {legendBuckets.map(([bucket, label]) => (
                <span key={bucket} className="pill" style={{ height: 28 }}>
                  <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: "50%", background: STATUS_BUCKET_COLORS[bucket] }} />
                  {label}
                </span>
              ))}
            </div>
            <IndiaMap pins={mapPins} selectedId={activeId} focusId={selectedStoreId} onSelect={setSelectedStoreId} withStores={withStores} />
            <p className="t-xs muted" style={{ margin: "14px 0 0", textAlign: "center" }}>
              Scroll or pinch to zoom, drag to move, double-click to zoom in. Select a pin or a row to zoom to the site.
            </p>
            {approxCount > 0 && (
              <p className="t-xs muted" style={{ margin: "6px 0 0", textAlign: "center" }}>
                {approxCount} {approxCount === 1 ? "site is" : "sites are"} shown at the middle of its state (dashed pin) because the city isn&apos;t recognised.
              </p>
            )}
            {unplaced.length > 0 && (
              <p className="t-xs" style={{ margin: "6px 0 0", textAlign: "center", color: "var(--risk)" }}>
                Not on the map (city and state not recognised): {unplaced.map((u) => u.name).join(", ")}.
              </p>
            )}
            <p className="t-xs muted" style={{ margin: "10px 0 0", textAlign: "center" }}>
              State boundaries follow the Government of India&apos;s official map.
            </p>
          </Card>
        </div>

        {/* Inspector and list */}
        <div style={{ flex: "2 1 340px", minWidth: 0, display: "flex", flexDirection: "column", gap: 16 }}>
          <Card>
            {selectedStore ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <span className="id">{selectedStore.storeId}</span>
                  <StatusChip status={selectedStore.status} />
                </div>
                <div>
                  <h2 className="t-h2" style={{ fontSize: 22, lineHeight: "28px" }}>{selectedStore.name}</h2>
                  <p className="t-sm muted" style={{ margin: "4px 0 0", display: "flex", alignItems: "center", gap: 6 }}>
                    <MapPin aria-hidden="true" style={{ width: 14, height: 14 }} />
                    {selectedStore.locationDetails.city}
                  </p>
                </div>
                <div>
                  <div className="t-sm" style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                    <span className="soft">Tasks done</span>
                    <span className="mono">
                      {selectedStore.completedTasks}/{selectedStore.totalTasks}
                    </span>
                  </div>
                  <ProgressBar
                    value={selectedStore.totalTasks > 0 ? (selectedStore.completedTasks / selectedStore.totalTasks) * 100 : 0}
                    label={`${selectedStore.name} tasks done`}
                  />
                </div>
                <dl style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0,1fr))", gap: 12, margin: 0 }}>
                  <div>
                    <dt className="t-over">Target</dt>
                    <dd className="mono t-sm" style={{ margin: "4px 0 0" }}>
                      {selectedStore.targetDoo ? formatIST(selectedStore.targetDoo, "dd MMM yy") : "TBD"}
                    </dd>
                  </div>
                  <div>
                    <dt className="t-over">Projected</dt>
                    <dd className="mono t-sm" style={{ margin: "4px 0 0" }}>
                      {selectedStore.actualProjectedDoo ? formatIST(selectedStore.actualProjectedDoo, "dd MMM yy") : "TBD"}
                    </dd>
                  </div>
                  <div>
                    <dt className="t-over">Snags</dt>
                    <dd style={{ margin: "4px 0 0" }}>
                      {selectedStore.criticalSnags > 0 ? (
                        <Tag tone="late">{selectedStore.criticalSnags} critical</Tag>
                      ) : selectedStore.snags > 0 ? (
                        <Tag tone="risk">{selectedStore.snags}</Tag>
                      ) : (
                        <Tag tone="neutral">—</Tag>
                      )}
                    </dd>
                  </div>
                </dl>
                <Button as="link" to={`/dashboard/stores/${selectedStore._id}`} variant="primary" block>
                  Open store
                </Button>
              </div>
            ) : (
              <EmptyState icon={MapPin} title="No sites match" body="Try another search or status." />
            )}
          </Card>

          <Card title={`${filteredPins.length} sites`} padded={false}>
            {filteredPins.length === 0 ? (
              <EmptyState icon={MapPin} title="No sites match" />
            ) : (
              <ul style={{ listStyle: "none", margin: 0, padding: 0, maxHeight: 360, overflowY: "auto" }}>
                {filteredPins.map((pin) => {
                  const on = pin.id === activeId;
                  const bucket = getStatusBucket(pin.status);
                  return (
                    <li key={pin.id} style={{ borderTop: "1px solid var(--line)" }}>
                      <button
                        type="button"
                        aria-pressed={on}
                        onClick={() => setSelectedStoreId(pin.id)}
                        style={{
                          width: "100%",
                          minHeight: 44,
                          display: "flex",
                          alignItems: "center",
                          gap: 12,
                          padding: "10px 20px",
                          background: on ? "var(--surface-2)" : "transparent",
                          border: 0,
                          textAlign: "left",
                          cursor: "pointer",
                          color: "var(--ink)",
                        }}
                      >
                        <span aria-hidden="true" style={{ width: 10, height: 10, borderRadius: "50%", flex: "none", background: STATUS_BUCKET_COLORS[bucket] }} />
                        <span style={{ minWidth: 0, flex: 1 }}>
                          <span style={{ display: "block", fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{pin.name}</span>
                          <span className="t-xs muted">
                            {pin.city} · {formatStatus(pin.status)}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
