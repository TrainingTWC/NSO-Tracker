import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowLeft, Menu, Plus } from "lucide-react";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { useAuth } from "../lib/auth-context";
import { getCurrentIST } from "../lib/utils";
import { IconButton } from "./ui/IconButton";
import { ThemeToggle } from "./ui/ThemeToggle";
import { Button } from "./ui/Button";

const PAGE_NAMES: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/dashboard/stores": "Stores",
  "/dashboard/stores/bulk-edit": "Bulk edit",
  "/dashboard/stores/new": "New site",
  "/dashboard/map": "Map",
  "/dashboard/gantt": "Timeline",
  "/dashboard/analytics": "Analytics",
  "/dashboard/editing": "Admin",
  "/change-password": "Change password",
};

const NEW_SITE_PAGES = ["/dashboard", "/dashboard/stores"];

/** Store pages show "← Stores / {storeId}" (mono). The route param is the Convex id. */
function convexIdFromPath(pathname: string): string | null {
  const match = pathname.match(/^\/dashboard\/stores\/([^/]+)(\/edit)?$/);
  if (!match || match[1] === "bulk-edit" || match[1] === "new") return null;
  return decodeURIComponent(match[1]);
}

function StoreCrumb({ id }: { id: string }) {
  const { token } = useAuth();
  const store = useQuery(api.stores.getStore, token ? { token, storeId: id as Id<"stores"> } : "skip");
  const label = store?.storeId ?? "…";
  return (
    <>
      <Link to="/dashboard/stores" className="crumb">
        <ArrowLeft aria-hidden="true" style={{ width: 16, height: 16 }} />
        Stores
      </Link>
      <span className="muted" aria-hidden="true">/</span>
      <span className="mono" aria-current="page" style={{ color: "var(--ink)", fontWeight: 600 }}>
        {label}
      </span>
    </>
  );
}

interface TopbarProps {
  onOpenNav: () => void;
  canCreate: boolean;
}

export function Topbar({ onOpenNav, canCreate }: TopbarProps) {
  const { pathname } = useLocation();
  const [clock, setClock] = useState(() => getCurrentIST("EEE dd MMM yyyy"));
  const [time, setTime] = useState(() => getCurrentIST("HH:mm"));

  useEffect(() => {
    const id = window.setInterval(() => {
      setClock(getCurrentIST("EEE dd MMM yyyy"));
      setTime(getCurrentIST("HH:mm"));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const convexId = convexIdFromPath(pathname);
  const pageName = PAGE_NAMES[pathname.replace(/\/$/, "")] ?? "NSO Tracker";
  const showNewSite = canCreate && NEW_SITE_PAGES.includes(pathname.replace(/\/$/, ""));

  return (
    <header className="topbar flex-nowrap h-16 px-4 md:px-8" style={{ minHeight: 64, padding: undefined }}>
      <IconButton icon={Menu} label="Open navigation" onClick={onOpenNav} className="hidden md:inline-flex lg:hidden" />

      <nav aria-label="Breadcrumb" style={{ minWidth: 0, display: "flex", alignItems: "center", gap: 8, fontSize: 14 }}>
        {convexId ? (
          <StoreCrumb id={convexId} />
        ) : (
          <span aria-current="page" style={{ color: "var(--ink)", fontWeight: 600 }}>
            {pageName}
          </span>
        )}
      </nav>

      <div style={{ flex: 1 }} />

      <div className="hidden sm:flex" style={{ alignItems: "center", gap: 6, fontSize: 13, color: "var(--ink-3)" }}>
        <span>{clock}</span>
        <span className="mono" style={{ color: "var(--ink-2)" }}>
          · {time}
        </span>
        <span>IST</span>
      </div>

      <ThemeToggle />

      {showNewSite && (
        <Button as="link" to="/dashboard/stores/new" variant="primary" size="sm" icon={Plus}>
          New site
        </Button>
      )}
    </header>
  );
}
