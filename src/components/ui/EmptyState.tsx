import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  body?: ReactNode;
  action?: ReactNode;
}

export function EmptyState({ icon: Icon, title, body, action }: EmptyStateProps) {
  return (
    <div style={{ textAlign: "center", padding: "36px 24px", display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
      <span
        aria-hidden="true"
        style={{ width: 44, height: 44, borderRadius: 12, background: "var(--sunken)", color: "var(--ink-2)", display: "inline-flex", alignItems: "center", justifyContent: "center", marginBottom: 4 }}
      >
        <Icon style={{ width: 22, height: 22 }} />
      </span>
      <h3 className="t-h2">{title}</h3>
      {body && <p className="t-sm muted" style={{ margin: 0, maxWidth: 380 }}>{body}</p>}
      {action && <div style={{ marginTop: 8, display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center" }}>{action}</div>}
    </div>
  );
}
