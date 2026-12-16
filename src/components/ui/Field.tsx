import { cloneElement, isValidElement, useId, type ReactElement, type ReactNode } from "react";

interface FieldProps {
  label: string;
  htmlFor: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: ReactNode;
}

export function Field({ label, htmlFor, hint, error, required, children }: FieldProps) {
  const reactId = useId();
  const descId = `${htmlFor}-desc-${reactId}`;
  const described = error || hint ? descId : undefined;

  const control = isValidElement(children)
    ? cloneElement(children as ReactElement<Record<string, unknown>>, {
        "aria-required": required || undefined,
        "aria-describedby": described,
      })
    : children;

  return (
    <div className="field">
      <label htmlFor={htmlFor} className="label">
        {label}
        {required && (
          <span aria-hidden="true" style={{ color: "var(--late)", marginLeft: 4 }}>
            *
          </span>
        )}
      </label>
      {control}
      {error ? (
        <span id={descId} role="alert" className="err-text">
          {error}
        </span>
      ) : hint ? (
        <span id={descId} className="hint">
          {hint}
        </span>
      ) : null}
    </div>
  );
}
