/** Shown while the saved session is being checked. */
export function SessionCheck() {
  return (
    <div className="min-h-dvh flex items-center justify-center p-6" style={{ background: "var(--bg)" }}>
      <div role="status" aria-live="polite" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
        <span className="sb-mark" aria-hidden="true" style={{ width: 40, height: 40, fontSize: 18 }}>
          N
        </span>
        <div className="skel" style={{ width: 120, height: 12 }} aria-hidden="true" />
        <p className="t-sm muted" style={{ margin: 0 }}>
          Checking your session…
        </p>
      </div>
    </div>
  );
}
