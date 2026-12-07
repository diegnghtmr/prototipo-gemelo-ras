import { useQuery } from "@tanstack/react-query";
import { latestQuery } from "@/shared/api/queries";
import { useNow } from "@/shared/hooks/useNow";
import { useLive } from "@/features/live-updates";
import { useSelection } from "@/features/source";
import { useStations } from "@/features/stations";
import { RANGE_OPTIONS, defaultRange, windowFor, type RangeOption, type RangeWindow } from "./series";

export interface RangeState {
  range: RangeOption;
  window: RangeWindow;
}

/**
 * Rango elegido y su ventana, compartidos por la planilla y el gráfico (un filtro arriba
 * de todo lo que acota). La ventana se ancla a la lectura más reciente de la estación.
 */
export function useRangeWindow(): RangeState {
  const { source, rangeChoice } = useSelection();
  const { selected } = useStations();
  const { refetchInterval } = useLive();
  const now = useNow(60_000);
  const latest = useQuery({ ...latestQuery(source, selected?.key, refetchInterval), enabled: selected !== undefined });

  const times = (latest.data ?? [])
    .filter((r) => r.station_key === selected?.key && r.value !== null)
    .map((r) => new Date(r.time).getTime());
  const anchor = times.length > 0 ? Math.max(...times) : selected?.last_seen ? new Date(selected.last_seen).getTime() : null;

  const rangeId = rangeChoice ?? defaultRange(anchor, now);
  const range = RANGE_OPTIONS.find((r) => r.id === rangeId) ?? RANGE_OPTIONS[0]!;
  const historyMs =
    selected?.first_seen && selected.last_seen
      ? new Date(selected.last_seen).getTime() - new Date(selected.first_seen).getTime()
      : null;
  return { range, window: windowFor(range, anchor ?? now, historyMs) };
}
