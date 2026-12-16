import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Link } from "react-router-dom";
import { LoaderCircle, type LucideIcon } from "lucide-react";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "danger-outline";
export type ButtonSize = "sm" | "md" | "lg";

interface CommonProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: LucideIcon;
  loading?: boolean;
  block?: boolean;
  className?: string;
  children?: ReactNode;
}

export type ButtonProps =
  | (CommonProps & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className" | "children"> & { as?: "button" })
  | (CommonProps & { as: "link"; to: string; id?: string; onClick?: () => void });

const CUSTOM_KEYS = new Set(["variant", "size", "icon", "loading", "block", "className", "children", "as"]);

function buttonClass(p: CommonProps): string {
  const { variant = "secondary", size = "md", block, className } = p;
  return [
    "btn",
    `btn-${variant}`,
    size === "sm" ? "btn-sm" : size === "lg" ? "btn-lg" : "",
    block ? "btn-block" : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");
}

export function Button(props: ButtonProps) {
  const { icon: Icon, loading = false, children } = props;
  const content = (
    <>
      {loading ? <LoaderCircle className="spin" aria-hidden="true" /> : Icon ? <Icon aria-hidden="true" /> : null}
      {children}
    </>
  );

  if (props.as === "link") {
    return (
      <Link to={props.to} id={props.id} className={buttonClass(props)} onClick={props.onClick} aria-busy={loading || undefined}>
        {content}
      </Link>
    );
  }

  const nativeProps = Object.fromEntries(
    Object.entries(props).filter(([key]) => !CUSTOM_KEYS.has(key)),
  );
  return (
    <button
      type="button"
      {...nativeProps}
      className={buttonClass(props)}
      disabled={props.disabled || loading}
      aria-busy={loading || undefined}
    >
      {content}
    </button>
  );
}
