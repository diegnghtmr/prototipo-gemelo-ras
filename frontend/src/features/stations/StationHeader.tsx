import { useNow } from "@/shared/hooks/useNow";
import { StatusTag } from "@/shared/components/StatusTag";
import { formatDateTimeShort, formatRelative } from "@/shared/lib/time";
import type { Station } from "@/shared/api/schemas";
import { FreshnessTag } from "./FreshnessTag";
import { stationName, stationPlace } from "./names";

/** Encabezado de la hoja: qué estanque se está mirando y cuándo habló por última vez. */
export function StationHeader({ station }: { station: Station }) {
  const now = useNow();
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h2 className="title-lg">{stationName(station)}</h2>
        <FreshnessTag station={station} now={now} />
        {!station.configured && (
          <StatusTag tone="neutral" title="Apareció sola con su primer mensaje; nadie la ha dado de alta">
            Sin configurar
          </StatusTag>
        )}
      </div>
      <dl className="flex flex-wrap gap-x-5 gap-y-1 text-body-sm">
        <div className="flex gap-1.5">
          <dt className="sr-only">Lugar</dt>
          <dd className="text-ink-2">{stationPlace(station)}</dd>
        </div>
        <div className="flex min-w-0 gap-1.5">
          <dt className="text-ink-3">Tópico</dt>
          <dd className="font-mono text-caption leading-5 [overflow-wrap:anywhere] text-ink-2">{station.topic || "Sin tópico"}</dd>
        </div>
        <div className="flex gap-1.5">
          <dt className="text-ink-3">Última recepción</dt>
          <dd className="num text-ink-2">
            {station.last_seen ? (
              <>
                <time dateTime={station.last_seen}>{formatDateTimeShort(station.last_seen)}</time>
                {station.source === "broker" && <span className="text-ink-3"> ({formatRelative(station.last_seen, now)})</span>}
              </>
            ) : (
              "Nunca"
            )}
          </dd>
        </div>
      </dl>
    </div>
  );
}
