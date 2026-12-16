import type { ReactNode } from "react";
import { ThemeToggle } from "./ui/ThemeToggle";

/** Shared frame for the signed-out pages that use a centred card (Activate, Change password). */
export function AuthFrame({ children, maxWidth = 460 }: { children: ReactNode; maxWidth?: number }) {
  return (
    <div className="min-h-dvh flex flex-col" style={{ background: "var(--bg)" }}>
      <header
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "16px 24px",
          background: "#1A1512",
          color: "#D9CFC6",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span className="sb-mark" aria-hidden="true" style={{ width: 32, height: 32 }}>
            N
          </span>
          <span style={{ color: "#FFFFFF", fontWeight: 700, fontFamily: "var(--font-display)" }}>NSO Tracker</span>
        </div>
        <ThemeToggle />
      </header>
      <main style={{ flex: 1, display: "flex", justifyContent: "center", padding: "32px 16px 48px" }}>
        <div style={{ width: "100%", maxWidth, display: "flex", flexDirection: "column", gap: 16 }}>{children}</div>
      </main>
    </div>
  );
}
