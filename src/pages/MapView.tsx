import { useState } from "react";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { useAuth } from "../lib/auth-context";
import { formatStatus, getStatusBadgeClass, STATUS_BUCKET_LABELS, STATUS_BUCKET_COLORS } from "../lib/utils";
import { useNavigate } from "react-router-dom";
import { Search, MapPin, ExternalLink, AlertTriangle } from "lucide-react";

// Geographic coordinates to map relative percentage coordinates for a premium customized India SVG overlay
interface StorePin {
  id: string;
  name: string;
  city: string;
  status: string;
  x: number; // Percent width of SVG
  y: number; // Percent height of SVG
  progress: number;
  snags: number;
}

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

export default function MapView() {
  const { token } = useAuth();
  const stores = useQuery(api.stores.listStores, token ? { token } : "skip");
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [selectedStoreId, setSelectedStoreId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  if (stores === undefined) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // Map stores to Pins
  const pins: StorePin[] = stores.map((s) => {
    const cityUpper = s.locationDetails.city.toUpperCase().trim();
    // Default coordinates in center of India if city is unrecognized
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
      progress: s.totalTasks > 0 ? Math.round((s.completedTasks / s.totalTasks) * 100) : 0,
      snags: s.snags,
    };
  });

  // Filter Pins
  const filteredPins = pins.filter((p) => {
    const matchesSearch =
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.city.toLowerCase().includes(search.toLowerCase());
    const matchesFilter = statusFilter === "ALL" || p.status === statusFilter;
    return matchesSearch && matchesFilter;
  });

  const selectedStore = stores.find((s) => s._id === selectedStoreId);
  const selectedPin = filteredPins.find((p) => p.id === selectedStoreId);

  const getPinColor = (status: string) => {
    switch (status) {
      case "PIPELINE":
        return "#F59E0B"; // Amber
      case "LOI_SIGNED":
        return "#FB923C"; // Orange
      case "SAM_APPROVED":
        return "#60A5FA"; // Blue
      case "AGREEMENT_SIGNED":
        return "#A78BFA"; // Violet
      case "OPS_APPROVED":
        return "#2DD4BF"; // Teal
      case "UNDER_CONSTRUCTION":
        return "#6366F1"; // Indigo
      case "HANDOVER_READY":
        return "#10B981"; // Emerald
      case "OPENED":
        return "#38BDF8"; // Sky
      case "DROPPED":
        return "#64748B"; // Slate
      default:
        return "#9CA3AF";
    }
  };

  return (
    <div>
      {/* Page Header */}
      <div className="mb-8 animate-in">
        <h1
          className="text-2xl font-bold text-white mb-1"
          style={{ fontFamily: "var(--font-display)" }}
        >
          Geographic Pipeline Map
        </h1>
        <p className="text-sm text-gray-500">
          Spatial overview of all active and live store installations.
        </p>
      </div>

      {/* Map Control Bar */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6 animate-in animate-in-delay-1">
        <div className="relative">
          <Search className="absolute left-3.5 top-3.5 w-4 h-4 text-gray-500" />
          <input
            id="map-search"
            className="input-field pl-10"
            placeholder="Search stores or cities..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div>
          <select
            id="map-status-filter"
            className="input-field"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="ALL">All Statuses</option>
            <option value="PIPELINE">Pipeline</option>
            <option value="LOI_SIGNED">LOI Signed</option>
            <option value="SAM_APPROVED">SAM Approved</option>
            <option value="AGREEMENT_SIGNED">Agreement Signed</option>
            <option value="OPS_APPROVED">Ops Approved</option>
            <option value="UNDER_CONSTRUCTION">Under Construction</option>
            <option value="HANDOVER_READY">Handover Ready</option>
            <option value="OPENED">Opened</option>
            <option value="DROPPED">Dropped</option>
          </select>
        </div>

        <div className="flex gap-2 justify-end flex-wrap">
          {Object.entries(STATUS_BUCKET_LABELS).map(([bucket, label]) => (
            <div
              key={bucket}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/5 bg-white/5 text-[11px] text-gray-400"
            >
              <span
                className="w-2.5 h-2.5 rounded-full"
                style={{ backgroundColor: STATUS_BUCKET_COLORS[bucket as keyof typeof STATUS_BUCKET_COLORS] }}
              />
              <span>{label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Main Map Interface */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* SVG Interactive Map (2/3 col) */}
        <div className="lg:col-span-2 glass-card-static p-6 flex items-center justify-center min-h-[500px] relative overflow-hidden animate-in animate-in-delay-2">
          {/* Decorative Grid Mesh */}
          <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.015)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.015)_1px,transparent_1px)] bg-[size:24px_24px]" />

          {/* Premium India SVG Map outline */}
          <svg
            viewBox="0 0 100 100"
            className="w-full max-w-[440px] aspect-[4/5] relative z-10 select-none filter drop-shadow-[0_12px_24px_rgba(0,0,0,0.5)]"
          >
            {/* Outline path representation of India border */}
            <path
              d="M32 8 C 30 10, 28 8, 25 10 C 22 12, 24 15, 20 18 C 16 20, 15 15, 12 20 C 10 24, 14 26, 12 30 C 10 32, 7 30, 6 34 C 5 38, 9 38, 8 42 C 7 46, 10 49, 12 52 C 14 55, 12 58, 15 62 C 18 66, 21 62, 23 66 C 25 70, 23 74, 25 78 C 27 82, 33 83, 35 88 C 37 92, 35 95, 38 97 C 40 98, 42 98, 43 95 C 44 92, 43 89, 44 86 C 45 83, 48 83, 49 80 C 50 77, 47 75, 47 71 C 47 67, 52 64, 52 60 C 52 56, 56 55, 57 51 C 58 47, 63 46, 66 43 C 69 40, 72 41, 75 38 C 78 35, 78 30, 81 27 C 84 24, 86 28, 89 25 C 92 22, 92 18, 89 16 C 86 14, 82 17, 79 15 C 76 13, 75 10, 71 10 C 67 10, 68 6, 65 5 C 62 4, 60 7, 57 6 C 54 5, 53 1, 50 1 C 47 1, 45 6, 42 6 C 39 6, 38 3, 35 4 C 32 5, 34 8, 32 8 Z"
              fill="rgba(17, 24, 39, 0.6)"
              stroke="rgba(99, 102, 241, 0.15)"
              strokeWidth="0.8"
            />
            {/* Regional Rivers/Dividers (Visual depth) */}
            <path
              d="M25 40 Q 35 45, 50 42 T 75 35"
              fill="none"
              stroke="rgba(99, 102, 241, 0.05)"
              strokeWidth="0.5"
            />
            <path
              d="M38 72 Q 45 70, 52 76"
              fill="none"
              stroke="rgba(99, 102, 241, 0.05)"
              strokeWidth="0.5"
            />

            {/* Pins */}
            {filteredPins.map((pin) => {
              const color = getPinColor(pin.status);
              const isSelected = selectedStoreId === pin.id;

              return (
                <g key={pin.id} className="cursor-pointer" onClick={() => setSelectedStoreId(pin.id)}>
                  {/* Outer Pulsing Aura */}
                  <circle
                    cx={pin.x}
                    cy={pin.y}
                    r={isSelected ? 6 : 4}
                    fill={color}
                    opacity="0.2"
                    className={pin.status === "UNDER_CONSTRUCTION" ? "animate-ping" : ""}
                    style={{ transformOrigin: `${pin.x}px ${pin.y}px` }}
                  />
                  {/* Pin core */}
                  <circle
                    cx={pin.x}
                    cy={pin.y}
                    r={isSelected ? 3 : 2}
                    fill={color}
                    stroke="rgba(255, 255, 255, 0.8)"
                    strokeWidth={isSelected ? 0.8 : 0.4}
                  />
                  {/* Label (Only show for selected or large scale) */}
                  {isSelected && (
                    <g>
                      <rect
                        x={pin.x - 18}
                        y={pin.y - 8}
                        width="36"
                        height="5"
                        rx="1"
                        fill="rgba(11, 15, 25, 0.9)"
                        stroke="rgba(255,255,255,0.15)"
                        strokeWidth="0.2"
                      />
                      <text
                        x={pin.x}
                        y={pin.y - 4.5}
                        fill="#fff"
                        fontSize="2.2"
                        fontWeight="bold"
                        textAnchor="middle"
                        style={{ fontFamily: "var(--font-display)" }}
                      >
                        {pin.name.substring(0, 20)}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}
          </svg>

          {/* Quick instructions */}
          <div className="absolute bottom-4 left-4 text-[10px] text-gray-500 z-20 bg-black/40 px-2.5 py-1.5 rounded-md backdrop-blur-md">
            Click on any locator pin to inspect details.
          </div>
        </div>

        {/* Selected Store Inspector (1/3 col) */}
        <div className="glass-card p-6 min-h-[500px] flex flex-col justify-between animate-in animate-in-delay-3">
          {selectedStore && selectedPin ? (
            <div className="flex-1 flex flex-col justify-between">
              <div className="space-y-6">
                <div className="flex items-start justify-between border-b border-white/5 pb-4">
                  <div>
                    <span className="text-[10px] text-indigo-400 font-mono block tracking-wider uppercase">
                      {selectedStore.storeId}
                    </span>
                    <h2
                      className="text-lg font-bold text-white mt-0.5"
                      style={{ fontFamily: "var(--font-display)" }}
                    >
                      {selectedStore.name}
                    </h2>
                    <p className="text-xs text-gray-500 flex items-center gap-1 mt-1">
                      <MapPin className="w-3.5 h-3.5 text-gray-500" />
                      {selectedStore.locationDetails.address}, {selectedPin.city}
                    </p>
                  </div>
                  <button
                    onClick={() => navigate(`/dashboard/stores/${selectedStore._id}`)}
                    className="p-1.5 rounded-lg border border-white/5 hover:border-indigo-500/50 hover:bg-indigo-500/5 text-gray-400 hover:text-white transition-all"
                    title="View Store Detail"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </button>
                </div>

                {/* Progress Indicators */}
                <div className="space-y-4">
                  <div>
                    <div className="flex justify-between text-xs font-semibold text-gray-400 mb-1.5">
                      <span>Installation Progress</span>
                      <span className="text-white">{selectedPin.progress}%</span>
                    </div>
                    <div className="w-full bg-white/5 h-2 rounded-full overflow-hidden border border-white/5">
                      <div
                        className="bg-gradient-to-r from-indigo-500 to-violet-500 h-full rounded-full transition-all duration-500"
                        style={{ width: `${selectedPin.progress}%` }}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-white/5 border border-white/5 rounded-xl p-3">
                      <span className="text-[10px] text-gray-600 block uppercase font-bold tracking-wider">Status</span>
                      <span className={`badge mt-1.5 ${getStatusBadgeClass(selectedStore.status)}`}>
                        {formatStatus(selectedStore.status)}
                      </span>
                    </div>

                    <div className="bg-white/5 border border-white/5 rounded-xl p-3">
                      <span className="text-[10px] text-gray-600 block uppercase font-bold tracking-wider">Delay Snags</span>
                      <div className="flex items-center gap-1.5 mt-1">
                        <AlertTriangle className={`w-4 h-4 ${selectedPin.snags > 0 ? "text-red-400 animate-pulse" : "text-gray-600"}`} />
                        <span className={`text-sm font-semibold ${selectedPin.snags > 0 ? "text-red-400" : "text-gray-400"}`}>
                          {selectedPin.snags} Active
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Detailed Parameters */}
                <div className="space-y-2.5 pt-4 border-t border-white/5 text-xs text-gray-400">
                  <div className="flex justify-between">
                    <span>Target Opening Date</span>
                    <span className="text-white font-mono">
                      {selectedStore.targetDoo ? new Date(selectedStore.targetDoo).toLocaleDateString("en-IN") : "Not Set"}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Projected Opening Date</span>
                    <span className="text-white font-mono">
                      {selectedStore.actualProjectedDoo
                        ? new Date(selectedStore.actualProjectedDoo).toLocaleDateString("en-IN")
                        : "Not Set"}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Task Milestones</span>
                    <span className="text-white">
                      {selectedStore.completedTasks} / {selectedStore.totalTasks} Done
                    </span>
                  </div>
                </div>
              </div>

              <button
                className="btn-primary w-full mt-6"
                onClick={() => navigate(`/dashboard/stores/${selectedStore._id}`)}
              >
                Go to Workspace
              </button>
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center text-gray-600 py-16">
              <MapPin className="w-10 h-10 mb-3 text-gray-700" />
              <p className="text-sm font-semibold">No Store Selected</p>
              <p className="text-xs max-w-[200px] mt-1">
                Select a locator node on the map to inspect granular pipeline data.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
