import { FlaskConical, RadioTower } from "lucide-react";
import { Segmented } from "@/shared/components/Segmented";
import { SOURCE_OPTIONS, sourceOption } from "./sources";
import { useSelection } from "./SelectionContext";

/** Franja del origen: qué datos se están mirando, siempre a la vista. */
export function SourceBar() {
  const { source, setSource } = useSelection();
  const Icon = source === "prueba" ? FlaskConical : RadioTower;
  return (
    <div className="border-b border-rule bg-sheet">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-2 px-4 py-2.5 sm:flex-row sm:items-center sm:gap-4 sm:px-6">
        <div className="flex items-center gap-3">
          <span id="source-label" className="label-md text-ink-2">
            Origen
          </span>
          <Segmented
            label="Origen de los datos"
            value={source}
            onChange={setSource}
            options={SOURCE_OPTIONS.map((o) => ({ value: o.id, label: o.label }))}
          />
        </div>
        <p data-testid="source-notice" className="flex min-w-0 items-start gap-1.5 text-body-sm text-ink-2">
          <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-ink-3" />
          <span>{sourceOption(source).notice}</span>
        </p>
      </div>
    </div>
  );
}
