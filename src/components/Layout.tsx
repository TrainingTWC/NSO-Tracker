import { useState, useEffect } from "react";
import { Outlet, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../lib/auth-context";
import { useTheme } from "../lib/theme-context";
import { getCurrentIST, formatDepartment } from "../lib/utils";
import {
  LayoutDashboard,
  LogOut,
  KeyRound,
  ChevronLeft,
  ChevronRight,
  Clock,
  Menu,
  Map,
  CalendarDays,
  BarChart3,
  Edit,
  Sun,
  Moon,
} from "lucide-react";

export default function Layout() {
  const { user, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [clock, setClock] = useState(getCurrentIST());
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const interval = setInterval(() => setClock(getCurrentIST()), 1000);
    return () => clearInterval(interval);
  }, []);

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  // 6 specific tabs requested by the user
  const allNavItems = [
    { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard, exact: true },
    { to: "/dashboard/map", label: "Map View", icon: Map },
    { to: "/dashboard/gantt", label: "Gantt Chart", icon: CalendarDays },
    { to: "/dashboard/analytics", label: "Analytics", icon: BarChart3 },
    {
      to: "/dashboard/editing",
      label: "Editing",
      icon: Edit,
      roles: ["Admin", "BD"] // Admin & BD can edit stores/settings
    },
  ];

  const navItems = allNavItems.filter(item => {
    if (!item.roles) return true;
    if (!user) return false;
    return user.department === "Admin" || item.roles.includes(user.department);
  });

  const initials = user?.name
    ? user.name
        .split(" ")
        .map((w) => w[0])
        .join("")
        .toUpperCase()
        .slice(0, 2)
    : "?";

  return (
    <div className="flex min-h-dvh" style={{ position: "relative", zIndex: 1 }}>
      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-30 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`sidebar transition-all duration-300 ${
          collapsed ? "!w-[72px]" : "w-[260px]"
        } ${mobileOpen ? "translate-x-0" : "-translate-x-full"} lg:translate-x-0`}
      >
        {/* Logo */}
        <div className="flex items-center gap-3 px-5 py-6 border-b border-white/5">
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
            style={{
              background: "linear-gradient(135deg, #6366F1, #8B5CF6)",
              boxShadow: "0 0 20px rgba(99,102,241,0.3)",
            }}
          >
            <span className="text-white text-sm font-bold" style={{ fontFamily: "var(--font-display)" }}>
              N
            </span>
          </div>
          {!collapsed && (
            <div>
              <p className="text-sm font-semibold text-white" style={{ fontFamily: "var(--font-display)" }}>
                NSO Tracker
              </p>
              <p className="text-[10px] text-gray-600 uppercase tracking-widest">
                Third Wave Coffee
              </p>
            </div>
          )}
        </div>

        {/* Nav Links */}
        <nav className="flex-1 py-4">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/dashboard"}
              className={({ isActive }) =>
                `sidebar-link ${isActive ? "active" : ""}`
              }
              onClick={() => setMobileOpen(false)}
            >
              <item.icon className="w-[18px] h-[18px] shrink-0" />
              {!collapsed && <span>{item.label}</span>}
            </NavLink>
          ))}
        </nav>

        {/* Collapse toggle */}
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="hidden lg:flex items-center justify-center gap-2 px-5 py-3 text-xs text-gray-600 hover:text-gray-400 border-t border-white/5 transition-colors"
        >
          {collapsed ? (
            <ChevronRight className="w-4 h-4" />
          ) : (
            <>
              <ChevronLeft className="w-4 h-4" />
              <span>Collapse</span>
            </>
          )}
        </button>
      </aside>

      {/* Main Content */}
      <div
        className="flex-1 flex flex-col transition-all duration-300"
        style={{ marginLeft: collapsed ? 72 : 260 }}
      >
        {/* Top Header */}
        <header className="top-header sticky top-0 z-20 flex items-center justify-between px-6 py-4">
          <button
            className="lg:hidden p-2 text-gray-400 hover:text-white"
            onClick={() => setMobileOpen(!mobileOpen)}
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="hidden lg:block" />

          <div className="flex items-center gap-4">
            {/* IST Clock */}
            <div className="hidden sm:flex items-center gap-2 text-xs" style={{ color: "var(--text-muted)" }}>
              <Clock className="w-3.5 h-3.5" />
              <span style={{ fontFamily: "var(--font-mono)" }}>{clock}</span>
              <span style={{ color: "var(--text-faint)" }}>IST</span>
            </div>

            {/* Theme Toggle */}
            <button
              id="theme-toggle-btn"
              className="theme-toggle"
              onClick={toggle}
              title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              aria-label="Toggle theme"
            >
              <span className="theme-toggle-knob">
                {theme === "dark" ? (
                  <Moon className="w-2.5 h-2.5 text-white" strokeWidth={2.5} />
                ) : (
                  <Sun className="w-2.5 h-2.5 text-white" strokeWidth={2.5} />
                )}
              </span>
            </button>

            {/* User Profile Pill */}
            {user && (
              <div className="flex items-center gap-3">
                <div
                  className="flex items-center gap-2.5 px-3 py-1.5 rounded-full"
                  style={{
                    background: "rgba(99,102,241,0.08)",
                    border: "1px solid rgba(99,102,241,0.15)",
                  }}
                >
                  <div
                    className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold text-white"
                    style={{
                      background: "linear-gradient(135deg, #6366F1, #8B5CF6)",
                    }}
                  >
                    {initials}
                  </div>
                  <div className="hidden sm:block">
                    <p className="text-xs font-medium text-white leading-tight">
                      {user.name}
                    </p>
                    <p className="text-[10px] text-indigo-400">
                      {formatDepartment(user.department)}
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => navigate("/change-password")}
                  className="p-2 text-gray-600 hover:text-indigo-400 transition-colors"
                  title="Change password"
                >
                  <KeyRound className="w-4 h-4" />
                </button>
                <button
                  id="logout-btn"
                  onClick={handleLogout}
                  className="p-2 text-gray-600 hover:text-red-400 transition-colors"
                  title="Sign out"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
