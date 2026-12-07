import { useQuery } from "@tanstack/react-query";
import { stationsQuery } from "@/shared/api/queries";
import type { Station } from "@/shared/api/schemas";
import { useLive } from "@/features/live-updates";
import { useSelection } from "@/features/source";

/** Estación mostrada: la elegida, o la primera configurada con lecturas, o la primera. */
export function resolveStation(stations: readonly Station[], choice: string | null): Station | undefined {
  return (
    stations.find((s) => s.key === choice) ??
    stations.find((s) => s.configured && s.last_seen !== null) ??
    stations.find((s) => s.last_seen !== null) ??
    stations[0]
  );
}

export function useStations() {
  const { source, stationChoice } = useSelection();
  const { refetchInterval } = useLive();
  const query = useQuery(stationsQuery(source, refetchInterval));
  const selected = query.data ? resolveStation(query.data, stationChoice) : undefined;
  return { ...query, source, selected };
}
