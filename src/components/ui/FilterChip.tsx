import type { ReactNode } from "react";

interface FilterChipProps {
  selected: boolean;
  count?: number;
  onClick: () => void;
  children: ReactNode;
}

export function FilterChip({ selected, count, onClick, children }: FilterChipProps) {
  return (
    <button type="button" className={`fchip${selected ? " on" : ""}`} aria-pressed={selected} onClick={onClick}>
      {children}
      {count !== undefined && <span className="n">{count}</span>}
    </button>
  );
}
