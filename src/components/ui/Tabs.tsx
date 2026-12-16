import { useRef, type KeyboardEvent } from "react";

export interface TabItem {
  key: string;
  label: string;
  count?: number;
  hidden?: boolean;
}

interface TabsProps {
  tabs: TabItem[];
  value: string;
  onChange: (key: string) => void;
  label?: string;
}

export function Tabs({ tabs, value, onChange, label = "Sections" }: TabsProps) {
  const visible = tabs.filter((t) => !t.hidden);
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

  const onKey = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let next = -1;
    if (e.key === "ArrowRight") next = (index + 1) % visible.length;
    if (e.key === "ArrowLeft") next = (index - 1 + visible.length) % visible.length;
    if (e.key === "Home") next = 0;
    if (e.key === "End") next = visible.length - 1;
    if (next < 0) return;
    e.preventDefault();
    onChange(visible[next].key);
    refs.current[next]?.focus();
  };

  return (
    <div role="tablist" aria-label={label} className="tabs">
      {visible.map((t, i) => {
        const on = t.key === value;
        return (
          <button
            key={t.key}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`tab-${t.key}`}
            aria-selected={on}
            tabIndex={on ? 0 : -1}
            className={`tab${on ? " on" : ""}`}
            onClick={() => onChange(t.key)}
            onKeyDown={(e) => onKey(e, i)}
          >
            {t.label}
            {t.count !== undefined && <span className="count">{t.count}</span>}
          </button>
        );
      })}
    </div>
  );
}
