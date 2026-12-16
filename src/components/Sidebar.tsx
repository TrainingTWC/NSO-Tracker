import { NavLink } from "react-router-dom";
import { ChevronLeft, ChevronRight, KeyRound, LayoutDashboard, LogOut, Map as MapIcon, CalendarDays, ChartColumn, SlidersHorizontal, Store } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useAuth } from "../lib/auth-context";
import { canSeeAdmin, formatDepartment } from "../lib/utils";
import { Avatar } from "./ui/Avatar";

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

const MAIN_NAV: NavItem[] = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/dashboard/stores", label: "Stores", icon: Store },
  { to: "/dashboard/map", label: "Map", icon: MapIcon },
  { to: "/dashboard/gantt", label: "Timeline", icon: CalendarDays },
  { to: "/dashboard/analytics", label: "Analytics", icon: ChartColumn },
];

const ADMIN_NAV: NavItem = { to: "/dashboard/editing", label: "Admin", icon: SlidersHorizontal };

interface SidebarProps {
  /** "rail" = desktop sidebar (collapsible). "drawer" = always expanded, used inside a drawer. */
  variant: "rail" | "drawer";
  collapsed?: boolean;
  onToggleCollapsed?: () => void;
  onNavigate?: () => void;
  onSignOut: () => void;
}

export function Sidebar({ variant, collapsed = false, onToggleCollapsed, onNavigate, onSignOut }: SidebarProps) {
  const { user } = useAuth();
  const isCollapsed = variant === "rail" && collapsed;
  const showAdmin = canSeeAdmin(user?.department);

  const linkClass = ({ isActive }: { isActive: boolean }) => `sb-link${isActive ? " on" : ""}`;
  const linkStyle = { justifyContent: isCollapsed ? "center" : undefined, padding: isCollapsed ? 0 : undefined };

  const renderLink = (item: NavItem) => (
    <NavLink
      key={item.to}
      to={item.to}
      end={item.end}
      className={linkClass}
      style={linkStyle}
      onClick={onNavigate}
      aria-label={isCollapsed ? item.label : undefined}
      title={isCollapsed ? item.label : undefined}
    >
      <item.icon aria-hidden="true" />
      {!isCollapsed && <span>{item.label}</span>}
    </NavLink>
  );

  return (
    <div
      className="sb"
      style={{
        width: "100%",
        maxWidth: "none",
        minHeight: 0,
        height: "100%",
        overflowY: "auto",
        padding: "20px 12px",
      }}
    >
      <div className="sb-brand" style={{ justifyContent: isCollapsed ? "center" : undefined, paddingLeft: isCollapsed ? 0 : undefined }}>
        <span className="sb-mark" aria-hidden="true">
          N
        </span>
        {!isCollapsed && (
          <div style={{ minWidth: 0 }}>
            <div style={{ color: "#FFFFFF", fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 15, lineHeight: "20px" }}>
              NSO Tracker
            </div>
            <div style={{ color: "#9C8F84", fontSize: 11, letterSpacing: ".08em", textTransform: "uppercase" }}>Third Wave Coffee</div>
          </div>
        )}
      </div>

      <nav aria-label="Main" style={{ display: "flex", flexDirection: "column", gap: 2 }}>
        {MAIN_NAV.map(renderLink)}
        {showAdmin && (
          <>
            {!isCollapsed ? <div className="sb-sec">Manage</div> : <div style={{ height: 12 }} aria-hidden="true" />}
            {renderLink(ADMIN_NAV)}
          </>
        )}
      </nav>

      <div style={{ flex: 1, minHeight: 24 }} />

      {user && (
        <div style={{ display: "flex", flexDirection: "column", gap: 2, borderTop: "1px solid #2E2621", paddingTop: 12 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              padding: isCollapsed ? "4px 0" : "4px 8px 10px",
              justifyContent: isCollapsed ? "center" : undefined,
            }}
          >
            <Avatar name={user.name} style={{ background: "#E8A25C", color: "#1A1512" }} />
            {!isCollapsed && (
              <div style={{ minWidth: 0 }}>
                <div style={{ color: "#FFFFFF", fontSize: 13, fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {user.name}
                </div>
                <div style={{ color: "#9C8F84", fontSize: 12 }}>{formatDepartment(user.department)}</div>
              </div>
            )}
          </div>
          <NavLink
            to="/change-password"
            className={linkClass}
            style={linkStyle}
            onClick={onNavigate}
            aria-label={isCollapsed ? "Change password" : undefined}
            title={isCollapsed ? "Change password" : undefined}
          >
            <KeyRound aria-hidden="true" />
            {!isCollapsed && <span>Change password</span>}
          </NavLink>
          <button
            type="button"
            id="logout-btn"
            className="sb-link"
            style={{ ...linkStyle, background: "none", border: 0, width: "100%", cursor: "pointer" }}
            onClick={onSignOut}
            aria-label={isCollapsed ? "Sign out" : undefined}
            title={isCollapsed ? "Sign out" : undefined}
          >
            <LogOut aria-hidden="true" />
            {!isCollapsed && <span>Sign out</span>}
          </button>
        </div>
      )}

      {variant === "rail" && onToggleCollapsed && (
        <button
          type="button"
          onClick={onToggleCollapsed}
          aria-expanded={!collapsed}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="sb-link"
          style={{ ...linkStyle, marginTop: 12, background: "none", border: 0, width: "100%", cursor: "pointer", color: "#9C8F84" }}
        >
          {collapsed ? <ChevronRight aria-hidden="true" /> : <ChevronLeft aria-hidden="true" />}
          {!collapsed && <span>Collapse sidebar</span>}
        </button>
      )}
    </div>
  );
}
