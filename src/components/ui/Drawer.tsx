import { useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useDialog } from "./useDialog";

interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  side?: "right" | "left";
  /** Width in px. Defaults to 440 (right) and 280 (left, mobile navigation). */
  width?: number;
  busy?: boolean;
}

export function Drawer({ open, onClose, title, description, children, footer, side = "right", width, busy = false }: DrawerProps) {
  const ref = useRef<HTMLDivElement>(null);
  useDialog(open, ref, onClose, busy);
  if (!open) return null;

  const w = width ?? (side === "left" ? 280 : 440);
  return createPortal(
    <div
      className="scrim"
      style={{ justifyContent: "stretch", alignItems: "stretch", padding: 0 }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <div
        ref={ref}
        className={`drawer${side === "left" ? " is-left" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        style={{ width: `min(${w}px, 100%)`, display: "flex", flexDirection: "column", overflow: "hidden" }}
      >
        <div className="card-hd">
          <div>
            <h2 className="t-h2">{title}</h2>
            {description && <p className="t-sm muted" style={{ margin: "4px 0 0" }}>{description}</p>}
          </div>
        </div>
        <div style={{ padding: 20, overflowY: "auto", flex: 1, display: "flex", flexDirection: "column", gap: 16 }}>
          {children}
        </div>
        {footer && (
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, padding: "16px 20px", borderTop: "1px solid var(--line)" }}>
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
