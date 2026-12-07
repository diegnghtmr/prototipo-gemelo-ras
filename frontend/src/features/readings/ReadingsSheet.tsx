import { useQuery } from "@tanstack/react-query";
import { FileSearch } from "lucide-react";
import { seriesQuery } from "@/shared/api/queries";
import { Region } from "@/shared/components/Region";
import { StatusTag } from "@/shared/components/StatusTag";
import { ErrorState } from "@/shared/components/StateBlock";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { formatValue } from "@/shared/lib/format";
import { formatDateTimeShort, formatRelative } from "@/shared/lib/time";
import { useNow } from "@/shared/hooks/useNow";
import { cn } from "@/shared/lib/utils";
import { useLive } from "@/features/live-updates";
import { useSelection } from "@/features/source";
import { useStations } from "@/features/stations";
import { summarize, toChartPoints, useRangeWindow } from "@/features/time-series";
import { useTrace } from "@/features/trace";
import { useStationVariables, type StationVariable } from "@/features/variables";
import { Sparkline } from "./Sparkline";

/** Planilla ancha: una fila, cinco columnas. Se decide por el ancho de la hoja, no de la ventana. */
const WIDE = "@min-[40rem]:grid-cols-[minmax(8rem,1.2fr)_minmax(6.5rem,auto)_7rem_minmax(5.5rem,1fr)_6rem] @min-[40rem]:[grid-template-areas:'name_value_trend_range_action']";

/** Planilla: una fila por variable con su último valor y su comportamiento en el rango. */
export function ReadingsSheet() {
  const { variables, chosen, choose, isPending, isError, refetch } = useStationVariables();
  const { selected } = useStations();

  if (!selected) return null;
  return (
    <Region id="readings" title="Lecturas" meta="Pulse una variable para verla en el gráfico.">
      {isError && <ErrorState title="No se pudieron cargar las lecturas" onRetry={refetch} />}
      {!isError && isPending && (
        <div className="flex flex-col gap-2" aria-busy="true" aria-label="Cargando lecturas">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-14" />
          ))}
        </div>
      )}
      {!isError && !isPending && (
        <div className="@container overflow-hidden rounded-md border border-rule bg-sheet">
          <div aria-hidden="true" className={cn("hidden items-center gap-4 bg-inset px-3 py-2 text-body-sm font-semibold text-ink-2 @min-[40rem]:grid", WIDE)}>
            <span>Variable</span>
            <span className="text-right">Último valor</span>
            <span>Tendencia</span>
            <span>En el rango</span>
            <span className="text-right">Mensaje</span>
          </div>
          <ul aria-label="Lecturas por variable" className="divide-y divide-rule">
            {variables.map((variable) => (
              <ReadingRow
                key={variable.key}
                variable={variable}
                selected={variable.key === chosen?.key}
                onSelect={() => choose(variable.key)}
              />
            ))}
          </ul>
        </div>
      )}
    </Region>
  );
}

function ReadingRow({ variable, selected, onSelect }: { variable: StationVariable; selected: boolean; onSelect: () => void }) {
  const { source } = useSelection();
  const { selected: station } = useStations();
  const { refetchInterval } = useLive();
  const { window } = useRangeWindow();
  const { open } = useTrace();
  const now = useNow();
  const series = useQuery({
    ...seriesQuery({ source, station: station?.key, variable: variable.key, ...window }, refetchInterval),
    enabled: station !== undefined,
  });
  const points = series.data ? toChartPoints(series.data.points) : [];
  const summary = summarize(points);
  const reading = variable.latest;
  const unit = variable.unit;

  return (
    <li
      className={cn(
        "relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 px-3 py-2.5",
        "[grid-template-areas:'name_value'_'trend_range'_'action_action']",
        WIDE,
        selected && "bg-tinta-wash",
      )}
    >
      {selected && <span aria-hidden="true" className="absolute inset-y-0 left-0 w-[3px] bg-tinta" />}
      <button
        type="button"
        aria-pressed={selected}
        onClick={onSelect}
        className="flex min-h-11 min-w-0 flex-wrap items-center gap-2 text-left text-body-md font-semibold text-ink [grid-area:name] after:absolute after:inset-0 after:content-['']"
      >
        {variable.name}
        {!variable.known && (
          <StatusTag tone="neutral" title="Llegó en un mensaje pero no está en el catálogo de variables">
            No reconocida
          </StatusTag>
        )}
      </button>
      <span className="flex flex-col items-end [grid-area:value]">
        {reading ? (
          <span className="figure-row text-ink">
            {formatValue(reading.value ?? NaN)}
            {unit && <span className="ml-1 text-body-sm font-normal text-ink-3">{unit}</span>}
          </span>
        ) : (
          <span className="text-body-md font-semibold text-ink-3">Sin dato</span>
        )}
        <span className="num text-caption text-ink-3">
          {reading ? (
            <>
              <time dateTime={reading.time}>{formatDateTimeShort(reading.time)}</time>
              {source === "broker" && <> ({formatRelative(reading.time, now)})</>}
            </>
          ) : (
            "No reportada"
          )}
        </span>
      </span>
      <span className="[grid-area:trend]">
        <Sparkline points={points} />
      </span>
      <span data-testid="range-extremes" className="num flex flex-col items-end text-body-sm text-ink-2 [grid-area:range] @min-[40rem]:items-start">
        {summary ? (
          <>
            <span>Mín {formatValue(summary.min)}</span>
            <span>Máx {formatValue(summary.max)}</span>
          </>
        ) : (
          <span className="text-ink-3">{series.isPending ? "Calculando" : "Sin lecturas en el rango"}</span>
        )}
      </span>
      <span className="relative z-10 flex [grid-area:action] @min-[40rem]:justify-end">
        {reading?.raw_message_id != null && (
          <button
            type="button"
            onClick={() => open({ messageId: reading.raw_message_id!, highlight: variable.key })}
            aria-label={`Ver mensaje original de ${variable.name}`}
            className="-ml-2 inline-flex h-9 items-center gap-1.5 rounded px-2 text-body-sm font-semibold text-tinta underline-offset-4 [@media(hover:hover)]:hover:underline @min-[40rem]:ml-0"
          >
            <FileSearch aria-hidden="true" className="size-4" strokeWidth={1.75} />
            Original
          </button>
        )}
      </span>
    </li>
  );
}
