import { Check } from "lucide-react";

export interface PasswordRule {
  label: string;
  ok: boolean;
}

/** Live checklist: a green tick when a rule is met, a grey dot when not. */
export function PasswordRules({ rules }: { rules: PasswordRule[] }) {
  return (
    <ul aria-label="Password rules" style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 6 }}>
      {rules.map((r) => (
        <li key={r.label} className="t-sm" style={{ display: "flex", alignItems: "center", gap: 8, color: r.ok ? "var(--ok)" : "var(--ink-3)" }}>
          {r.ok ? (
            <Check aria-hidden="true" style={{ width: 14, height: 14 }} />
          ) : (
            <span aria-hidden="true" style={{ width: 6, height: 6, borderRadius: "50%", background: "var(--line-2)", marginLeft: 4, marginRight: 4 }} />
          )}
          <span>
            {r.label}
            {r.ok ? " (met)" : ""}
          </span>
        </li>
      ))}
    </ul>
  );
}
