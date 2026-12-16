import { useCallback, useRef, useState, type ReactNode } from "react";
import { CircleCheck, TriangleAlert, X } from "lucide-react";
import { ToastContext, type ToastFn } from "./toast-context";

type ToastTone = "ok" | "error";
interface ToastItem {
  id: number;
  tone: ToastTone;
  text: string;
}

const HIDE_AFTER_MS = 4000;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(1);

  const toast = useCallback<ToastFn>(({ tone, text }) => {
    const id = nextId.current++;
    setItems((list) => [...list, { id, tone, text }]);
    window.setTimeout(() => setItems((list) => list.filter((i) => i.id !== id)), HIDE_AFTER_MS);
  }, []);

  const dismiss = (id: number) => setItems((list) => list.filter((i) => i.id !== id));

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div className="fixed right-4 left-4 md:left-auto md:right-6 bottom-[88px] md:bottom-6 z-[60] flex flex-col gap-2 items-center md:items-end pointer-events-none">
        {items.map((item) => {
          const isError = item.tone === "error";
          const Icon = isError ? TriangleAlert : CircleCheck;
          return (
            <div
              key={item.id}
              role={isError ? "alert" : "status"}
              className="pointer-events-auto flex items-start gap-3 max-w-[420px] w-full"
              style={{
                background: "var(--surface)",
                border: "1px solid var(--line)",
                borderLeft: `4px solid ${isError ? "var(--late)" : "var(--ok)"}`,
                borderRadius: 12,
                boxShadow: "var(--shadow-2)",
                padding: "12px 14px",
                color: "var(--ink)",
                fontSize: 14,
              }}
            >
              <Icon aria-hidden="true" style={{ width: 18, height: 18, flex: "none", marginTop: 1, color: isError ? "var(--late)" : "var(--ok)" }} />
              <span style={{ flex: 1 }}>{item.text}</span>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => dismiss(item.id)}
                className="icon-btn"
                style={{ width: 28, height: 28 }}
              >
                <X aria-hidden="true" style={{ width: 14, height: 14 }} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

