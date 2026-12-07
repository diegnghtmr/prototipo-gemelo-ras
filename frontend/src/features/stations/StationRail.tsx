import { useNow } from "@/shared/hooks/useNow";
import { StatusTag } from "@/shared/components/StatusTag";
import { ErrorState } from "@/shared/components/StateBlock";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { cn } from "@/shared/lib/utils";
import { useSelection } from "@/features/source";
import { FreshnessTag } from "./FreshnessTag";
import { stationName, stationPlace } from "./names";
import { useStations } from "./useStations";

/** Riel de estaciones (escritorio): lista de estanques del origen elegido. */
export function StationRail() {
  const { data, isPending, isError, refetch, selected } = useStations();
  const { setStationChoice } = useSelection();
  const now = useNow();

  return (
    <section aria-labelledby="stations-title" className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="stations-title" className="title-md">
          Estaciones
        </h2>
        {data && <span className="num text-body-sm text-ink-3">{data.length}</span>}
      </div>
      {isPending && (
        <div className="flex flex-col gap-2" aria-busy="true" aria-label="Cargando estaciones">
          <Skeleton className="h-16" />
          <Skeleton className="h-16" />
        </div>
      )}
      {isError && <ErrorState title="No se pudieron cargar las estaciones" onRetry={() => void refetch()} />}
      {data?.length === 0 && <p className="text-body-sm text-ink-3">Ninguna todavía.</p>}
      {data && data.length > 0 && (
        <ul aria-label="Estaciones" className="flex flex-col gap-1">
          {data.map((station) => {
            const current = station.key === selected?.key;
            return (
              <li key={station.key}>
                <button
                  type="button"
                  aria-current={current ? "true" : undefined}
                  onClick={() => setStationChoice(station.key)}
                  className={cn(
                    "relative flex w-full flex-col gap-1 rounded px-3 py-2.5 text-left transition-colors duration-100",
                    "[@media(hover:hover)]:hover:bg-inset",
                    current && "bg-tinta-wash [@media(hover:hover)]:hover:bg-tinta-wash",
                  )}
                >
                  {current && <span aria-hidden="true" className="absolute inset-y-2 left-0 w-[3px] rounded-full bg-tinta" />}
                  <span className="flex items-center justify-between gap-2">
                    <span className="text-body-md font-semibold text-ink">{stationName(station)}</span>
                    <FreshnessTag station={station} now={now} />
                  </span>
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-body-sm text-ink-3">
                    {stationPlace(station)}
                    {!station.configured && <StatusTag tone="neutral">Sin configurar</StatusTag>}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
