import { useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useDialog } from "./useDialog";

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  /** True while saving: blocks Esc and scrim clicks. */
  busy?: boolean;
}

export function Modal({ open, onClose, title, description, children, footer, busy = false }: ModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const descId = useId();
  useDialog(open, dialogRef, onClose, busy);

  if (!open) return null;

  return createPortal(
    <div
      className="scrim"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
      >
        <div className="card-hd">
          <div>
            <h2 id={titleId} className="t-h2">
              {title}
            </h2>
            {description && (
              <p id={descId} className="t-sm muted" style={{ margin: "4px 0 0" }}>
                {description}
              </p>
            )}
          </div>
        </div>
        <div className="card-bd" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {children}
        </div>
        {footer && (
          <div
            style={{
              display: "flex",
              justifyContent: "flex-end",
              gap: 8,
              flexWrap: "wrap",
              padding: "16px 20px",
              borderTop: "1px solid var(--line)",
            }}
          >
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
