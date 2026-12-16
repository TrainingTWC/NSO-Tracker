import { useState } from "react";
import { Outlet, useNavigate } from "react-router-dom";
import { ChartColumn, KeyRound, LogOut, SlidersHorizontal } from "lucide-react";
import { useAuth } from "../lib/auth-context";
import { canSeeAdmin } from "../lib/utils";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";
import { MobileTabBar } from "./MobileTabBar";
import { Drawer } from "./ui/Drawer";
import { Button } from "./ui/Button";

const COLLAPSE_KEY = "nso.sidebar.collapsed";
const RAIL_WIDTH = 232;
const COLLAPSED_WIDTH = 72;

function readCollapsed(): boolean {
  try {
    return localStorage.getItem(COLLAPSE_KEY) === "true";
  } catch {
    return false;
  }
}

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [navOpen, setNavOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  const toggleCollapsed = () => {
    const next = !collapsed;
    setCollapsed(next);
    try {
      localStorage.setItem(COLLAPSE_KEY, String(next));
    } catch {
      // storage blocked: the choice lasts for this visit only
    }
  };

  const handleSignOut = async () => {
    setMoreOpen(false);
    setNavOpen(false);
    await logout();
    navigate("/login");
  };

  const canCreate = user?.department === "Admin" || user?.department === "BD";
  const showAdmin = canSeeAdmin(user?.department);
  const railWidth = collapsed ? COLLAPSED_WIDTH : RAIL_WIDTH;

  return (
    <div className="shell" style={{ flexWrap: "nowrap", position: "relative", zIndex: 1 }}>
      <aside
        className="hidden lg:block"
        aria-label="Sidebar"
        style={{
          width: railWidth,
          flex: `0 0 ${railWidth}px`,
          position: "sticky",
          top: 0,
          height: "100vh",
          overflow: "hidden",
          transition: "width .2s ease",
        }}
      >
        <Sidebar variant="rail" collapsed={collapsed} onToggleCollapsed={toggleCollapsed} onSignOut={handleSignOut} />
      </aside>

      <div className="main">
        <Topbar onOpenNav={() => setNavOpen(true)} canCreate={canCreate} />
        <main className="content px-4 md:px-8 pt-6 md:pt-7 pb-[calc(76px+env(safe-area-inset-bottom))] md:pb-12">
          <Outlet />
        </main>
      </div>

      <MobileTabBar onMore={() => setMoreOpen(true)} />

      <Drawer open={navOpen} onClose={() => setNavOpen(false)} title="Navigation" side="left" width={280}>
        <div style={{ margin: "-20px", height: "calc(100dvh - 60px)" }}>
          <Sidebar variant="drawer" onNavigate={() => setNavOpen(false)} onSignOut={handleSignOut} />
        </div>
      </Drawer>

      <Drawer open={moreOpen} onClose={() => setMoreOpen(false)} title="More" side="left" width={280}>
        <Button as="link" to="/dashboard/analytics" variant="ghost" icon={ChartColumn} block className="justify-start" onClick={() => setMoreOpen(false)}>
          Analytics
        </Button>
        {showAdmin && (
          <Button as="link" to="/dashboard/editing" variant="ghost" icon={SlidersHorizontal} block className="justify-start" onClick={() => setMoreOpen(false)}>
            Admin
          </Button>
        )}
        <Button as="link" to="/change-password" variant="ghost" icon={KeyRound} block className="justify-start" onClick={() => setMoreOpen(false)}>
          Change password
        </Button>
        <Button variant="ghost" icon={LogOut} block className="justify-start" onClick={handleSignOut}>
          Sign out
        </Button>
      </Drawer>
    </div>
  );
}
