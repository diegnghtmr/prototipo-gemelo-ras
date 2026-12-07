import { CircleCheck, CircleDashed, OctagonAlert } from "lucide-react";
import { useNow } from "@/shared/hooks/useNow";
import { formatRelative } from "@/shared/lib/time";
import { cn } from "@/shared/lib/utils";
import { useSourceHealth, type HealthTone } from "./useSourceHealth";

const LOOK: Record<HealthTone, { icon: typeof CircleCheck; color: string }> = {
  ok: { icon: CircleCheck, color: "text-ok" },
  fault: { icon: OctagonAlert, color: "text-fault" },
  idle: { icon: CircleDashed, color: "text-ink-3" },
};

/** Estado de la ingesta del origen elegido, en una línea. El detalle está en la vista Ingesta. */
export function ConnectionStatus() {
  const { tone, headline, health } = useSourceHealth();
  const now = useNow();
  const { icon: Icon, color } = LOOK[tone];
  return (
    <p role="status" aria-live="polite" data-testid="connection-status" className="flex min-w-0 items-center gap-1.5 text-body-sm md:gap-2">
      <Icon aria-hidden="true" className={cn("size-4 shrink-0", color)} strokeWidth={2} />
      <span className={cn("font-semibold", tone === "idle" ? "text-ink-2" : color)}>{headline}</span>
      {health?.last_message_at && (
        <span className="hidden truncate text-ink-3 md:inline">Último mensaje {formatRelative(health.last_message_at, now)}</span>
      )}
    </p>
  );
}
