import type { CSSProperties } from "react";

export function Avatar({ name, style }: { name: string; style?: CSSProperties }) {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join("");
  return (
    <span className="avatar" aria-hidden="true" style={style}>
      {initials || "?"}
    </span>
  );
}
