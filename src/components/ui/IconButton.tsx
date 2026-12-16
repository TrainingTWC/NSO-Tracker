import type { ButtonHTMLAttributes, ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  label: string;
  icon: LucideIcon;
  tone?: "default" | "danger";
  children?: ReactNode;
}

export function IconButton({ label, icon: Icon, tone = "default", className, style, ...rest }: IconButtonProps) {
  return (
    <button
      type="button"
      {...rest}
      aria-label={label}
      title={label}
      className={`icon-btn${className ? ` ${className}` : ""}`}
      style={tone === "danger" ? { color: "var(--late)", ...style } : style}
    >
      <Icon aria-hidden="true" />
    </button>
  );
}
