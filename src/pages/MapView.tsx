import { useState } from "react";
import { useQuery } from "convex/react";
import { MapPin, Search } from "lucide-react";
import { api } from "../../convex/_generated/api";
import { useAuth } from "../lib/auth-context";
import { formatIST, formatStatus, getStatusPhase, STATUS_BUCKET_LABELS, getStatusBucket, STATUS_BUCKET_COLORS, type StatusBucket } from "../lib/utils";
import { PageHeader } from "../components/ui/PageHeader";
import { PageSkeleton } from "../components/ui/PageSkeleton";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { EmptyState } from "../components/ui/EmptyState";
import { Input, Select } from "../components/ui/Input";
import { ProgressBar } from "../components/ui/ProgressBar";
import { StatusChip } from "../components/ui/StatusChip";
import { Tag } from "../components/ui/Tag";

// Approximate coordinate mappings for major Indian hubs on our SVG projection
const CITY_COORDINATES: Record<string, { x: number; y: number }> = {
  BANGALORE: { x: 38, y: 72 },
  BENGALURU: { x: 38, y: 72 },
  MUMBAI: { x: 22, y: 55 },
  DELHI: { x: 32, y: 25 },
  "NEW DELHI": { x: 32, y: 25 },
  CHENNAI: { x: 44, y: 76 },
  HYDERABAD: { x: 39, y: 60 },
  KOLKATA: { x: 68, y: 46 },
  PUNE: { x: 24, y: 58 },
  AHMEDABAD: { x: 19, y: 42 },
  JAIPUR: { x: 26, y: 31 },
  CHANDIGARH: { x: 31, y: 17 },
  KOCHI: { x: 35, y: 84 },
  COIMBATORE: { x: 38, y: 80 },
};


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

  // Map stores to pins (same positions as before)
  const pins = stores.map((s) => {
    const cityUpper = s.locationDetails.city.toUpperCase().trim();
    const coords = CITY_COORDINATES[cityUpper] || {
      x: 35 + (s.storeId.charCodeAt(0) % 20),
      y: 40 + (s.storeId.charCodeAt(1) % 25),
    };
    return {
      id: s._id,
      name: s.name,
      city: s.locationDetails.city,
      status: s.status,
      x: coords.x,
      y: coords.y,
    };
  });

  const query = search.toLowerCase();
  const filteredPins = pins.filter((p) => {
    const matchesSearch = p.name.toLowerCase().includes(query) || p.city.toLowerCase().includes(query);
    const matchesFilter = statusFilter === "ALL" || p.status === statusFilter;
    return matchesSearch && matchesFilter;
  });

  const activeId = filteredPins.some((p) => p.id === selectedStoreId) ? selectedStoreId : (filteredPins[0]?.id ?? null);
  const selectedStore = stores.find((s) => s._id === activeId);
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
            <div
              style={{
                position: "relative",
                aspectRatio: "4 / 5",
                maxWidth: 520,
                margin: "0 auto",
                background: "var(--sunken)",
                border: "1px solid var(--line-2)",
                borderRadius: 12,
              }}
            >
              <svg viewBox="0 0 100 100" className="w-full h-full select-none" role="img" aria-label="Map of India with a pin for each site">
                <path d="M32 8 C 30 10, 28 8, 25 10 C 22 12, 24 15, 20 18 C 16 20, 15 15, 12 20 C 10 24, 14 26, 12 30 C 10 32, 7 30, 6 34 C 5 38, 9 38, 8 42 C 7 46, 10 49, 12 52 C 14 55, 12 58, 15 62 C 18 66, 21 62, 23 66 C 25 70, 23 74, 25 78 C 27 82, 33 83, 35 88 C 37 92, 35 95, 38 97 C 40 98, 42 98, 43 95 C 44 92, 43 89, 44 86 C 45 83, 48 83, 49 80 C 50 77, 47 75, 47 71 C 47 67, 52 64, 52 60 C 52 56, 56 55, 57 51 C 58 47, 63 46, 66 43 C 69 40, 72 41, 75 38 C 78 35, 78 30, 81 27 C 84 24, 86 28, 89 25 C 92 22, 92 18, 89 16 C 86 14, 82 17, 79 15 C 76 13, 75 10, 71 10 C 67 10, 68 6, 65 5 C 62 4, 60 7, 57 6 C 54 5, 53 1, 50 1 C 47 1, 45 6, 42 6 C 39 6, 38 3, 35 4 C 32 5, 34 8, 32 8 Z" fill="var(--surface-2)" stroke="var(--line-2)" strokeWidth="0.8" />
                {filteredPins.map((pin) => {
                  const isSelected = activeId === pin.id;
                  const color = PHASE_VAR[getStatusPhase(pin.status)] ?? "var(--viz-drop)";
                  return (
                    <g key={pin.id} className="cursor-pointer" onClick={() => setSelectedStoreId(pin.id)}>
                      <circle cx={pin.x} cy={pin.y} r={isSelected ? 3 : 2} style={{ fill: color }} stroke="var(--surface)" strokeWidth={isSelected ? 0.9 : 0.5} />
                      {isSelected && <circle cx={pin.x} cy={pin.y} r={4.6} fill="none" stroke="var(--ink)" strokeWidth="0.7" />}
                    </g>
                  );
                })}
              </svg>
            </div>
            <p className="t-xs muted" style={{ margin: "14px 0 0", textAlign: "center" }}>
              Pins are placed by city. Select a pin or a row to see the site.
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
