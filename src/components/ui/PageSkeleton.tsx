interface PageSkeletonProps {
  variant?: "page" | "table" | "detail";
}

export function PageSkeleton({ variant = "page" }: PageSkeletonProps) {
  return (
    <div aria-busy="true" role="status" aria-label="Loading" style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <span className="sr-only">Loading</span>
      <div className="skel" style={{ height: 34, width: "38%", maxWidth: 360 }} />
      {variant === "table" ? (
        <div className="card" style={{ padding: 20, display: "flex", flexDirection: "column", gap: 12 }}>
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="skel" style={{ height: 18, width: `${92 - i * 6}%` }} />
          ))}
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 16 }}>
          {Array.from({ length: variant === "detail" ? 2 : 4 }).map((_, i) => (
            <div key={i} className="card" style={{ padding: 20, display: "flex", flexDirection: "column", gap: 12, minHeight: 120 }}>
              <div className="skel" style={{ height: 12, width: "40%" }} />
              <div className="skel" style={{ height: 36, width: "60%" }} />
              <div className="skel" style={{ height: 12, width: "75%" }} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
