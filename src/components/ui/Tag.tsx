import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { delayTone, formatDelay } from "../../lib/utils";

export type TagTone = "late" | "risk" | "ok" | "neutral";

export function Tag({ tone, children, icon: Icon }: { tone: TagTone; children: ReactNode; icon?: LucideIcon }) {
  return (
    <span className={`tag tag-${tone}`}>
      {Icon && <Icon aria-hidden="true" />}
      {children}
    </span>
  );
}

/** Delay tag using the rules in the spec (section 2.4). */
export function DelayTag({ days, movesOpening }: { days: number; movesOpening?: boolean }) {
  const tone: TagTone = movesOpening ? "late" : delayTone(days);
  let text: string;
  if (days === 0) text = "on time";
  else if (days < 0) text = `${formatDelay(days)} early`;
  else text = formatDelay(days);
  if (movesOpening) text += " · moves opening";
  return <Tag tone={tone}>{text}</Tag>;
}
