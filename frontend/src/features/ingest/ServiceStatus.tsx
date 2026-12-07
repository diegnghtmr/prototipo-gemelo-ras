import { CircleCheck, CircleDashed, OctagonAlert } from "lucide-react";
import { Region } from "@/shared/components/Region";
import { StatusTag } from "@/shared/components/StatusTag";
import { useNow } from "@/shared/hooks/useNow";
import { formatDateTime, formatRelative } from "@/shared/lib/time";
import { useSourceHealth } from "@/features/health";
import { LIVE_STATE, POLL_INTERVAL_MS, useLive, type LiveState } from "@/features/live-updates";

const LIVE_TEXT: Record<LiveState, string> = {
  [LIVE_STATE.CONNECTING]: "Conectando",
  [LIVE_STATE.LIVE]: "Activo: los cambios llegan al instante",
  [LIVE_STATE.RECONNECTING]: "Reconectando",
  [LIVE_STATE.POLLING]: `Sin canal; se consulta cada ${POLL_INTERVAL_MS / 1000} s`,
};

/** Estado del servicio para el origen elegido. */
export function ServiceStatus() {
  const { tone, headline, health, db, isError } = useSourceHealth();
  const live = useLive();
  const now = useNow();
  return (
    <Region id="service" title="Estado del servicio">
      <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-body-sm sm:grid-cols-[auto_1fr]">
        <dt className="text-ink-3">Ingesta de este origen</dt>
        <dd>
          <StatusTag tone={tone === "ok" ? "ok" : tone === "fault" ? "fault" : "neutral"} icon={tone === "ok" ? CircleCheck : tone === "fault" ? OctagonAlert : CircleDashed}>
            {headline}
          </StatusTag>
        </dd>
        <dt className="text-ink-3">Base de datos</dt>
        <dd className="text-ink">{isError ? "Sin información" : db === undefined ? "Comprobando" : db ? "Disponible" : "Sin conexión"}</dd>
        <dt className="text-ink-3">Canal en tiempo real</dt>
        <dd className="text-ink">{LIVE_TEXT[live.state]}</dd>
        <dt className="text-ink-3">Último mensaje</dt>
        <dd className="num text-ink">
          {health?.last_message_at ? (
            <>
              <time dateTime={health.last_message_at}>{formatDateTime(health.last_message_at)}</time>
              <span className="text-ink-3"> ({formatRelative(health.last_message_at, now)})</span>
            </>
          ) : (
            "Aún no se ha recibido ningún mensaje"
          )}
        </dd>
      </dl>
    </Region>
  );
}
