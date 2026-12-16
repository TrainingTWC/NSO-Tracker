import { formatStatus } from "../../lib/utils";

const STAGES = [
  "PIPELINE",
  "LOI_SIGNED",
  "SAM_APPROVED",
  "AGREEMENT_SIGNED",
  "OPS_APPROVED",
  "UNDER_CONSTRUCTION",
  "HANDOVER_READY",
  "OPENED",
];

export function StageStepper({ status }: { status: string }) {
  if (status === "DROPPED") return null;
  const current = STAGES.indexOf(status);
  const currentIndex = current < 0 ? 0 : current;
  const label = formatStatus(STAGES[currentIndex]);

  return (
    <div>
      <div className="md:hidden" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <p className="t-sm soft" style={{ margin: 0 }}>
          Stage {currentIndex + 1} of 8 · <strong>{label}</strong>
        </p>
        <Bar currentIndex={currentIndex} />
      </div>
      <ol
        className="hidden md:grid"
        aria-label="Lifecycle stage"
        style={{ gridTemplateColumns: "repeat(8, minmax(0, 1fr))", gap: 6, listStyle: "none", margin: 0, padding: 0 }}
      >
        {STAGES.map((s, i) => {
          const isCurrent = i === currentIndex;
          const done = i <= currentIndex;
          return (
            <li key={s} aria-current={isCurrent ? "step" : undefined} style={{ display: "flex", flexDirection: "column", gap: 8, minWidth: 0 }}>
              <span
                aria-hidden="true"
                style={{ height: 6, borderRadius: 999, background: done ? "var(--ink)" : "var(--line-2)" }}
              />
              <span className="t-xs" style={{ color: isCurrent ? "var(--ink)" : "var(--ink-3)", fontWeight: isCurrent ? 700 : 400 }}>
                {formatStatus(s)}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function Bar({ currentIndex }: { currentIndex: number }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(8, minmax(0, 1fr))", gap: 6 }} aria-hidden="true">
      {STAGES.map((s, i) => (
        <span key={s} style={{ height: 6, borderRadius: 999, background: i <= currentIndex ? "var(--ink)" : "var(--line-2)" }} />
      ))}
    </div>
  );
}
