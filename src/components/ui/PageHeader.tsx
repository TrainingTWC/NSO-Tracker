import type { ReactNode } from "react";
import { ChevronLeft } from "lucide-react";
import { Link } from "react-router-dom";

interface PageHeaderProps {
  title: string;
  subtitle?: ReactNode;
  actions?: ReactNode;
  crumb?: { to: string; label: string };
}

export function PageHeader({ title, subtitle, actions, crumb }: PageHeaderProps) {
  return (
    <header className="page-hd">
      <div style={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 0 }}>
        {crumb && (
          <Link to={crumb.to} className="crumb">
            <ChevronLeft aria-hidden="true" style={{ width: 16, height: 16 }} />
            {crumb.label}
          </Link>
        )}
        <h1 className="t-h1">{title}</h1>
        {subtitle && <p className="t-body muted" style={{ margin: 0 }}>{subtitle}</p>}
      </div>
      {actions && <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>{actions}</div>}
    </header>
  );
}
