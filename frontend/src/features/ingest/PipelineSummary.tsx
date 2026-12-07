import { useQuery } from "@tanstack/react-query";
import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { summaryQuery } from "@/shared/api/queries";
import { Region } from "@/shared/components/Region";
import { ErrorState } from "@/shared/components/StateBlock";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { formatDateTimeShort } from "@/shared/lib/time";
import { cn } from "@/shared/lib/utils";
import { useLive } from "@/features/live-updates";
import { useSelection } from "@/features/source";

const count = (n: number) => n.toLocaleString("es-CO");

/** Recorrido de los datos: del mensaje recibido a la lectura guardada, con sus conteos. */
export function PipelineSummary() {
  const { source } = useSelection();
  const { refetchInterval } = useLive();
  const { data, isPending, isError, refetch } = useQuery(summaryQuery(source, refetchInterval));

  return (
    <Region
      id="pipeline"
      title="Recorrido de los datos"
      meta={
        data?.first_received_at && data.last_received_at
          ? `Mensajes recibidos entre el ${formatDateTimeShort(data.first_received_at)} y el ${formatDateTimeShort(data.last_received_at)}`
          : undefined
      }
    >
      {isPending && <Skeleton className="h-24" aria-label="Cargando el resumen" />}
      {isError && <ErrorState title="No se pudo cargar el resumen de la ingesta" onRetry={() => void refetch()} />}
      {data && (
        <ol aria-label="Recorrido de los datos" className="grid grid-cols-2 gap-px overflow-hidden rounded-md border border-rule bg-rule lg:grid-cols-4">
          <Step label="Recibidos" value={count(data.valid_messages + data.quarantined_messages)} note="Mensajes que llegaron al tópico" next />
          <Step label="Válidos" value={count(data.valid_messages)} note="Pasaron las reglas de calidad" next />
          <Step
            label="En cuarentena"
            value={count(data.quarantined_messages)}
            note={data.quarantined_messages > 0 ? "Guardados con su error, sin lecturas" : "Ninguno rechazado"}
            fault={data.quarantined_messages > 0}
            next
          />
          <Step label="Lecturas guardadas" value={count(data.readings)} note={`En ${count(data.stations)} ${data.stations === 1 ? "estación" : "estaciones"}`} />
        </ol>
      )}
    </Region>
  );
}

function Step({ label, value, note, fault, next }: { label: string; value: string; note: ReactNode; fault?: boolean; next?: boolean }) {
  return (
    <li className="relative flex flex-col gap-1 bg-sheet px-4 py-3">
      <span className="text-body-sm text-ink-2">{label}</span>
      <span className={cn("title-lg", fault ? "text-fault" : "text-ink")}>{value}</span>
      <span className="text-caption text-ink-3">{note}</span>
      {next && (
        <ChevronRight aria-hidden="true" className="absolute top-1/2 right-1 hidden size-4 -translate-y-1/2 text-ink-3 lg:block" />
      )}
    </li>
  );
}
