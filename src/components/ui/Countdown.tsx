import { daysUntil } from "../../lib/utils";

export type CountdownTone = "late" | "risk" | "ok" | "neutral" | "inverse";

const TONE_COLOR: Record<CountdownTone, string> = {
  late: "var(--late)",
  risk: "var(--risk)",
  ok: "var(--ok)",
  neutral: "var(--ink)",
  inverse: "#FFFFFF",
};

interface CountdownProps {
  date?: string;
  size: "xl" | "md";
  tone?: CountdownTone;
}

/** Days to a date in IST: "D–37", "Today", or "D+4" once the date has passed. */
export function Countdown({ date, size, tone = "neutral" }: CountdownProps) {
  if (!date) {
    return <span className="t-sm muted">No date yet</span>;
  }
  const n = daysUntil(date);
  let text: string;
  let label: string;
  if (n === 0) {
    text = "Today";
    label = "Opens today";
  } else if (n > 0) {
    text = `D–${n}`;
    label = `${n} days to opening`;
  } else {
    text = `D+${Math.abs(n)}`;
    label = `${Math.abs(n)} days past the date`;
  }
  const style =
    size === "xl"
      ? { fontSize: 64, lineHeight: "60px", letterSpacing: "-0.02em" }
      : { fontSize: 24, lineHeight: "28px", letterSpacing: "-0.01em" };
  return (
    <time
      dateTime={date}
      aria-label={label}
      className="display"
      style={{ ...style, color: TONE_COLOR[tone], fontVariantNumeric: "tabular-nums", display: "inline-block" }}
    >
      {text}
    </time>
  );
}
