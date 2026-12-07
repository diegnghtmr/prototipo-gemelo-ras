import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/shared/lib/utils";

export type Tone = "ok" | "delay" | "fault" | "neutral";

const TONE: Record<Tone, string> = {
  ok: "bg-ok-wash text-ok",
  delay: "bg-delay-wash text-delay",
  fault: "bg-fault-wash text-fault",
  neutral: "bg-inset text-ink-2",
};

/** Estado con texto y, cuando el color tiene significado, con icono (nunca color solo). */
export function StatusTag({
  tone,
  icon: Icon,
  children,
  title,
  className,
}: {
  tone: Tone;
  icon?: LucideIcon;
  children: ReactNode;
  title?: string;
  className?: string;
}) {
  return (
    <span
      title={title}
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-sm px-1.5 py-0.5 text-caption font-semibold whitespace-nowrap",
        TONE[tone],
        className,
      )}
    >
      {Icon && <Icon aria-hidden="true" className="size-3.5" strokeWidth={2} />}
      {children}
    </span>
  );
}
