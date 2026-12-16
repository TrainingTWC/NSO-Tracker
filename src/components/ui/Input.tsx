import type { InputHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";
import type { LucideIcon } from "lucide-react";

function controlClass(invalid?: boolean, readOnly?: boolean, disabled?: boolean, className?: string) {
  return [
    "input",
    invalid ? "is-error" : "",
    readOnly || disabled ? "is-readonly" : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");
}

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
  icon?: LucideIcon;
  mono?: boolean;
}

export function Input({ invalid, icon: Icon, mono, className, style, ...rest }: InputProps) {
  const input = (
    <input
      {...rest}
      className={controlClass(invalid, rest.readOnly, rest.disabled, className)}
      aria-invalid={invalid || undefined}
      style={mono ? { fontFamily: "var(--font-mono)", ...style } : style}
    />
  );
  if (!Icon) return input;
  return (
    <div className="input-wrap">
      <Icon aria-hidden="true" />
      {input}
    </div>
  );
}

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  invalid?: boolean;
  mono?: boolean;
}

export function Select({ invalid, mono, className, style, children, ...rest }: SelectProps) {
  return (
    <select
      {...rest}
      className={controlClass(invalid, false, rest.disabled, className)}
      aria-invalid={invalid || undefined}
      style={mono ? { fontFamily: "var(--font-mono)", ...style } : style}
    >
      {children}
    </select>
  );
}

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  invalid?: boolean;
  mono?: boolean;
}

export function Textarea({ invalid, mono, className, style, ...rest }: TextareaProps) {
  return (
    <textarea
      {...rest}
      className={controlClass(invalid, rest.readOnly, rest.disabled, className)}
      aria-invalid={invalid || undefined}
      style={mono ? { fontFamily: "var(--font-mono)", ...style } : style}
    />
  );
}
