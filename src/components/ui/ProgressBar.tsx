interface ProgressBarProps {
  value: number;
  tone?: "default" | "late" | "ok";
  label: string;
  className?: string;
}

export function ProgressBar({ value, tone = "default", label, className }: ProgressBarProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  const toneClass = tone === "default" ? "" : tone;
  return (
    <div
      className={`bar ${toneClass}${className ? ` ${className}` : ""}`.trim()}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={clamped}
      aria-label={label}
    >
      <span style={{ width: `${clamped}%` }} />
    </div>
  );
}
