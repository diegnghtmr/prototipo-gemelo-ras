import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/components/ui/select";
import { ErrorState } from "@/shared/components/StateBlock";
import { useSelection } from "@/features/source";
import { stationName, stationPlace } from "./names";
import { useStations } from "./useStations";

/** Selector de estación para pantallas angostas: reemplaza al riel. */
export function StationPicker() {
  const { data, isError, refetch, selected } = useStations();
  const { setStationChoice } = useSelection();
  if (isError) return <ErrorState title="No se pudieron cargar las estaciones" onRetry={() => void refetch()} />;
  return (
    <label className="flex flex-col gap-1">
      <span className="label-md text-ink-2">Estación</span>
      <Select value={selected?.key ?? ""} onValueChange={setStationChoice} disabled={!data?.length}>
        <SelectTrigger className="h-11 w-full border-control-edge bg-sheet text-body-md">
          <SelectValue placeholder={data ? "Sin estaciones" : "Cargando estaciones"} />
        </SelectTrigger>
        <SelectContent>
          {(data ?? []).map((s) => (
            <SelectItem key={s.key} value={s.key} className="min-h-11">
              {stationName(s)}, {stationPlace(s)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </label>
  );
}
