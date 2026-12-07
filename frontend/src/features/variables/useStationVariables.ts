import { useQuery } from "@tanstack/react-query";
import { latestQuery, variablesQuery } from "@/shared/api/queries";
import type { LatestReading, Variable } from "@/shared/api/schemas";
import { useLive } from "@/features/live-updates";
import { useSelection } from "@/features/source";
import { useStations } from "@/features/stations";

export interface StationVariable {
  key: string;
  name: string;
  unit: string;
  /** `false`: llegó en un mensaje pero no está en el catálogo. */
  known: boolean;
  /** Última lectura de esta estación; `null` = sin dato (nunca se muestra como 0). */
  latest: LatestReading | null;
}

/**
 * Variables de una estación: todas las del catálogo (las que faltan quedan «Sin dato»)
 * más las no reconocidas que esta estación sí reportó. Una variable no reconocida que
 * mandó otra estación no aparece aquí.
 */
export function buildStationVariables(
  catalog: readonly Variable[],
  latest: readonly LatestReading[],
  station: string | undefined,
): StationVariable[] {
  const mine = latest.filter((r) => r.station_key === station);
  const byKey = new Map(mine.map((r) => [r.variable, r]));
  const known = catalog
    .filter((v) => v.known)
    .map<StationVariable>((v) => {
      const reading = byKey.get(v.key) ?? null;
      return { key: v.key, name: v.name, unit: reading?.unit || v.unit, known: true, latest: reading };
    });
  const knownKeys = new Set(known.map((v) => v.key));
  const unknown = mine
    .filter((r) => !knownKeys.has(r.variable))
    .map<StationVariable>((r) => ({ key: r.variable, name: r.variable, unit: r.unit, known: false, latest: r }));
  return [...known, ...unknown];
}

export function useStationVariables() {
  const { source, variableChoice, setVariableChoice } = useSelection();
  const { selected } = useStations();
  const { refetchInterval } = useLive();
  const catalog = useQuery(variablesQuery());
  const latest = useQuery({ ...latestQuery(source, selected?.key, refetchInterval), enabled: selected !== undefined });

  const variables =
    catalog.data && latest.data ? buildStationVariables(catalog.data, latest.data, selected?.key) : [];
  const chosen = variables.find((v) => v.key === variableChoice) ?? variables[0];

  return {
    variables,
    chosen,
    choose: setVariableChoice,
    isPending: catalog.isPending || (selected !== undefined && latest.isPending),
    isError: catalog.isError || latest.isError,
    refetch: () => {
      void catalog.refetch();
      void latest.refetch();
    },
  };
}
