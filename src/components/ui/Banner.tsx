import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { CircleCheck, Info, TriangleAlert } from "lucide-react";

export type BannerTone = "info" | "warn" | "late" | "ok";

const DEFAULT_ICON: Record<BannerTone, LucideIcon> = {
  info: Info,
  warn: TriangleAlert,
  late: TriangleAlert,
  ok: CircleCheck,
};

interface BannerProps {
  tone: BannerTone;
  title?: string;
  children: ReactNode;
  icon?: LucideIcon;
  className?: string;
}

export function Banner({ tone, title, children, icon, className }: BannerProps) {
  const Icon = icon ?? DEFAULT_ICON[tone];
  const urgent = tone === "late" || tone === "warn";
  return (
    <div
      className={`banner banner-${tone}${className ? ` ${className}` : ""}`}
      role={urgent ? "alert" : "status"}
    >
      <Icon aria-hidden="true" />
      <div>
        {title && <div style={{ fontWeight: 600 }}>{title}</div>}
        {children}
      </div>
    </div>
  );
}
