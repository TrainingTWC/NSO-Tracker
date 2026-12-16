import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Maximize2, Minus, Plus } from "lucide-react";
import { INDIA_STATES, MAP_H, MAP_W } from "../lib/indiaMapData";

export interface MapPin {
  id: string;
  label: string; // for the screen reader and tooltip
  x: number;
  y: number;
  color: string;
  /** true = placed at the middle of the state, not the city */
  approx?: boolean;
}

interface View {
  k: number;
  tx: number;
  ty: number;
}

const MIN_K = 1;
const MAX_K = 16;
const FOCUS_K = 6;
const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));

function clampView(v: View): View {
  const k = clamp(v.k, MIN_K, MAX_K);
  return { k, tx: clamp(v.tx, MAP_W - MAP_W * k, 0), ty: clamp(v.ty, MAP_H - MAP_H * k, 0) };
}

// The 36 state shapes only change when the highlighted set changes, so they are
// not redrawn on every pan/zoom frame.
const Land = memo(function Land({ withStores }: { withStores: Set<string> }) {
  return (
    <g>
      {INDIA_STATES.map((s) => (
        <path
          key={s.name}
          d={s.d}
          fillRule="evenodd"
          vectorEffect="non-scaling-stroke"
          style={{
            fill: withStores.has(s.name) ? "var(--accent-soft)" : "var(--surface)",
            stroke: "var(--line-2)",
            strokeWidth: 0.9,
            strokeLinejoin: "round",
          }}
        >
          <title>{s.name}</title>
        </path>
      ))}
    </g>
  );
});

function ControlButton({ label, icon: Icon, onClick }: { label: string; icon: typeof Plus; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      style={{
        width: 40,
        height: 40,
        display: "grid",
        placeItems: "center",
        background: "var(--surface)",
        color: "var(--ink)",
        border: "1px solid var(--line-2)",
        borderRadius: 8,
        cursor: "pointer",
      }}
    >
      <Icon aria-hidden="true" style={{ width: 18, height: 18 }} />
    </button>
  );
}

interface Cluster {
  key: string;
  x: number;
  y: number;
  pins: MapPin[];
  spread: boolean;
}

function buildClusters(pins: MapPin[], k: number): Cluster[] {
  const near = 32 / k; // map units that are about 20 screen px at this zoom
  const out: { x: number; y: number; pins: MapPin[] }[] = [];
  for (const p of pins) {
    const hit = out.find((c) => Math.hypot(c.x - p.x, c.y - p.y) < near);
    if (hit) {
      hit.pins.push(p);
      hit.x = hit.pins.reduce((a, q) => a + q.x, 0) / hit.pins.length;
      hit.y = hit.pins.reduce((a, q) => a + q.y, 0) / hit.pins.length;
    } else out.push({ x: p.x, y: p.y, pins: [p] });
  }
  return out.map((c, i) => {
    const identical = c.pins.every((p) => Math.hypot(p.x - c.pins[0].x, p.y - c.pins[0].y) < 0.05);
    return { key: `${i}-${c.pins[0].id}`, x: c.x, y: c.y, pins: c.pins, spread: c.pins.length > 1 && identical && k >= 4 };
  });
}

export default function IndiaMap({
  pins,
  selectedId,
  focusId,
  onSelect,
  withStores,
}: {
  pins: MapPin[];
  /** highlighted pin */
  selectedId: string | null;
  /** zoom to this pin when it changes (only a deliberate choice, not the default highlight) */
  focusId: string | null;
  onSelect: (id: string) => void;
  withStores: Set<string>;
}) {
  const [view, setView] = useState<View>({ k: 1, tx: 0, ty: 0 });
  const viewRef = useRef(view);
  useLayoutEffect(() => {
    viewRef.current = view;
  });
  const wrapRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const raf = useRef<number | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ dist: number; k: number } | null>(null);
  const moved = useRef(false);

  const stop = useCallback(() => {
    if (raf.current !== null) cancelAnimationFrame(raf.current);
    raf.current = null;
  }, []);

  const flyTo = useCallback((x: number, y: number, k: number) => {
    stop();
    const to = clampView({ k, tx: MAP_W / 2 - x * k, ty: MAP_H / 2 - y * k });
    const from = viewRef.current;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setView(to);
      return;
    }
    const t0 = performance.now();
    const dur = 520;
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / dur);
      const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      // zoom in log-space so the speed feels even
      const kk = Math.exp(Math.log(from.k) + (Math.log(to.k) - Math.log(from.k)) * e);
      setView(clampView({ k: kk, tx: from.tx + (to.tx - from.tx) * e, ty: from.ty + (to.ty - from.ty) * e }));
      raf.current = t < 1 ? requestAnimationFrame(step) : null;
    };
    raf.current = requestAnimationFrame(step);
  }, [stop]);

  useEffect(() => stop, [stop]);

  // Selecting a store (from a pin or the list) zooms to it.
  const lastFocus = useRef<string | null>(null);
  useEffect(() => {
    if (!focusId || focusId === lastFocus.current) return;
    const p = pins.find((q) => q.id === focusId);
    if (!p) return;
    lastFocus.current = focusId;
    flyTo(p.x, p.y, Math.max(viewRef.current.k, FOCUS_K));
  }, [focusId, pins, flyTo]);

  // Screen position to map units.
  const toMap = (clientX: number, clientY: number) => {
    const r = svgRef.current!.getBoundingClientRect();
    return { x: ((clientX - r.left) / r.width) * MAP_W, y: ((clientY - r.top) / r.height) * MAP_H, w: r.width };
  };

  const zoomAt = useCallback((mx: number, my: number, factor: number) => {
    stop();
    const v = viewRef.current;
    const k = clamp(v.k * factor, MIN_K, MAX_K);
    const f = k / v.k;
    setView(clampView({ k, tx: mx - (mx - v.tx) * f, ty: my - (my - v.ty) * f }));
  }, [stop]);

  // Wheel zoom needs a non-passive listener so the page doesn't scroll too.
  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoomAt(((e.clientX - r.left) / r.width) * MAP_W, ((e.clientY - r.top) / r.height) * MAP_H, Math.exp(-e.deltaY * 0.0018));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomAt]);

  const onPointerDown = (e: React.PointerEvent) => {
    stop();
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    moved.current = false;
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      gesture.current = { dist: Math.hypot(a.x - b.x, a.y - b.y), k: viewRef.current.k };
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    const cur = { x: e.clientX, y: e.clientY };
    pointers.current.set(e.pointerId, cur);
    const r = svgRef.current!.getBoundingClientRect();
    const unit = MAP_W / r.width;
    if (pointers.current.size === 2 && gesture.current) {
      const [a, b] = [...pointers.current.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const mid = toMap((a.x + b.x) / 2, (a.y + b.y) / 2);
      const target = gesture.current.k * (d / gesture.current.dist);
      zoomAt(mid.x, mid.y, target / viewRef.current.k);
      moved.current = true;
    } else if (pointers.current.size === 1) {
      const dx = cur.x - prev.x;
      const dy = cur.y - prev.y;
      if (!moved.current && Math.hypot(dx, dy) < 2) return;
      if (!moved.current) svgRef.current?.setPointerCapture?.(e.pointerId);
      moved.current = true;
      const v = viewRef.current;
      setView(clampView({ k: v.k, tx: v.tx + dx * unit, ty: v.ty + dy * unit }));
    }
  };

  const onPointerUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) gesture.current = null;
  };

  const clusters = useMemo(() => buildClusters(pins, view.k), [pins, view.k]);
  const inv = 1 / view.k;
  const bigLabels = view.k >= 2.2;

  // A plain function (not a component) so pins are not remounted on every frame.
  const renderPin = (pin: MapPin, dx = 0, dy = 0) => {
    const sel = pin.id === selectedId;
    return (
      <g
        key={pin.id}
        role="button"
        tabIndex={0}
        aria-label={pin.label}
        aria-pressed={sel}
        style={{ cursor: "pointer", outline: "none" }}
        transform={`translate(${dx} ${dy})`}
        onClick={(e) => {
          e.stopPropagation();
          if (!moved.current) onSelect(pin.id);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onSelect(pin.id);
          }
        }}
      >
        <title>{pin.label}</title>
        <circle r={16} fill="transparent" />
        {sel && <circle r={13} fill="none" style={{ stroke: "var(--ink)" }} strokeWidth={2} />}
        <circle
          r={sel ? 8.5 : 7}
          style={{ fill: pin.color, stroke: "var(--surface)" }}
          strokeWidth={2}
          strokeDasharray={pin.approx ? "3 2" : undefined}
        />
      </g>
    );
  };

  return (
    <div
      ref={wrapRef}
      style={{
        position: "relative",
        aspectRatio: `${MAP_W} / ${MAP_H}`,
        // Keep the exact aspect ratio (so pointer maths matches the drawing) but never taller than 72% of the screen.
        width: `min(100%, 640px, calc(72vh * ${MAP_W / MAP_H}))`,
        margin: "0 auto",
        background: "var(--sunken)",
        border: "1px solid var(--line-2)",
        borderRadius: 12,
        overflow: "hidden",
        touchAction: "none",
      }}
    >
      <svg
        ref={svgRef}
        viewBox={`0 0 ${MAP_W} ${MAP_H}`}
        className="select-none"
        style={{ width: "100%", height: "100%", display: "block", cursor: "grab" }}
        role="group"
        aria-label="Map of India with state borders and a pin for each site. Scroll or pinch to zoom, drag to move."
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onDoubleClick={(e) => {
          const m = toMap(e.clientX, e.clientY);
          zoomAt(m.x, m.y, 2);
        }}
      >
        <g transform={`translate(${view.tx} ${view.ty}) scale(${view.k})`}>
          <Land withStores={withStores} />

          {/* state names: those with sites always, the rest once zoomed in */}
          {INDIA_STATES.map((s) => {
            const area = (s.bbox[2] - s.bbox[0]) * (s.bbox[3] - s.bbox[1]);
            const show = withStores.has(s.name) ? area * view.k * view.k > 900 : bigLabels && area * view.k * view.k > 2500;
            if (!show) return null;
            return (
              <text
                key={s.name}
                transform={`translate(${s.cx} ${s.cy}) scale(${inv})`}
                textAnchor="middle"
                pointerEvents="none"
                style={{ font: "600 10px var(--font-ui)", fill: "var(--ink-3)", paintOrder: "stroke", stroke: "var(--surface)", strokeWidth: 3 }}
              >
                {s.name}
              </text>
            );
          })}

          {clusters.map((c) => (
            <g key={c.key} transform={`translate(${c.x} ${c.y}) scale(${inv})`}>
              {c.pins.length === 1 ? (
                renderPin(c.pins[0])
              ) : c.spread ? (
                c.pins.map((p, i) => {
                  const a = (i / c.pins.length) * Math.PI * 2 - Math.PI / 2;
                  const r = 14 + c.pins.length * 3;
                  return renderPin(p, Math.cos(a) * r, Math.sin(a) * r);
                })
              ) : (
                <g
                  role="button"
                  tabIndex={0}
                  aria-label={`${c.pins.length} sites here. Zoom in.`}
                  style={{ cursor: "pointer", outline: "none" }}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!moved.current) flyTo(c.x, c.y, Math.max(view.k * 3, FOCUS_K));
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      flyTo(c.x, c.y, Math.max(view.k * 3, FOCUS_K));
                    }
                  }}
                >
                  <title>{`${c.pins.length} sites: ${c.pins.map((p) => p.label.split(",")[0]).join(", ")}`}</title>
                  <circle r={14} style={{ fill: "var(--ink)", stroke: "var(--surface)" }} strokeWidth={2} />
                  <text textAnchor="middle" dy="0.35em" pointerEvents="none" style={{ font: "700 12px var(--font-ui)", fill: "var(--on-primary)" }}>
                    {c.pins.length}
                  </text>
                </g>
              )}
            </g>
          ))}
        </g>
      </svg>

      <div style={{ position: "absolute", top: 10, right: 10, display: "flex", flexDirection: "column", gap: 6 }}>
        <ControlButton label="Zoom in" icon={Plus} onClick={() => zoomAt(MAP_W / 2, MAP_H / 2, 1.8)} />
        <ControlButton label="Zoom out" icon={Minus} onClick={() => zoomAt(MAP_W / 2, MAP_H / 2, 1 / 1.8)} />
        <ControlButton label="Show all of India" icon={Maximize2} onClick={() => flyTo(MAP_W / 2, MAP_H / 2, 1)} />
      </div>
    </div>
  );
}
