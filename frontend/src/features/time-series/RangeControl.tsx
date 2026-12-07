import { Segmented } from "@/shared/components/Segmented";
import { useSelection, type RangeChoice } from "@/features/source";
import { RANGE_OPTIONS } from "./series";
import { useRangeWindow } from "./useRangeWindow";

/** Fila de rango: acota la planilla y el gráfico a la vez. */
export function RangeControl() {
  const { setRangeChoice } = useSelection();
  const { range } = useRangeWindow();
  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className="label-md text-ink-2">Rango</span>
      <Segmented<RangeChoice>
        label="Rango de tiempo"
        value={range.id}
        onChange={setRangeChoice}
        options={RANGE_OPTIONS.map((o) => ({ value: o.id, label: o.label }))}
      />
    </div>
  );
}
