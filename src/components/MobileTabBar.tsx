import { NavLink } from "react-router-dom";
import { CalendarDays, House, Map as MapIcon, MoreHorizontal, Store } from "lucide-react";

const TABS = [
  { to: "/dashboard", label: "Home", icon: House, end: true },
  { to: "/dashboard/stores", label: "Stores", icon: Store, end: false },
  { to: "/dashboard/map", label: "Map", icon: MapIcon, end: false },
  { to: "/dashboard/gantt", label: "Timeline", icon: CalendarDays, end: false },
];

const itemStyle = {
  flex: 1,
  minWidth: 44,
  minHeight: 44,
  display: "flex",
  flexDirection: "column" as const,
  alignItems: "center",
  justifyContent: "center",
  gap: 2,
  fontSize: 11,
  color: "var(--ink-3)",
  background: "none",
  border: 0,
  textDecoration: "none",
};

export function MobileTabBar({ onMore }: { onMore: () => void }) {
  return (
    <nav
      aria-label="Primary"
      className="flex md:hidden"
      style={{
        position: "fixed",
        left: 0,
        right: 0,
        bottom: 0,
        height: "calc(60px + env(safe-area-inset-bottom))",
        paddingBottom: "env(safe-area-inset-bottom)",
        background: "var(--surface)",
        borderTop: "1px solid var(--line)",
        zIndex: 40,
      }}
    >
      {TABS.map((t) => (
        <NavLink
          key={t.to}
          to={t.to}
          end={t.end}
          style={({ isActive }) => ({ ...itemStyle, color: isActive ? "var(--ink)" : "var(--ink-3)", fontWeight: isActive ? 600 : 500 })}
        >
          <t.icon aria-hidden="true" style={{ width: 20, height: 20 }} />
          {t.label}
        </NavLink>
      ))}
      <button type="button" onClick={onMore} style={itemStyle} aria-haspopup="dialog">
        <MoreHorizontal aria-hidden="true" style={{ width: 20, height: 20 }} />
        More
      </button>
    </nav>
  );
}
