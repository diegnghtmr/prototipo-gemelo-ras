import { EmptyState } from "@/shared/components/StateBlock";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { TIME_ZONE_LABEL } from "@/shared/lib/time";
import { ReadingsSheet } from "@/features/readings";
import { StationHeader, StationPicker, StationRail, useStations } from "@/features/stations";
import { RangeControl, TimeSeries } from "@/features/time-series";

/** UI-001 Monitoreo: riel de estaciones y la hoja del estanque elegido. */
export function MonitorView() {
  const wide = useMediaQuery("(min-width: 1024px)");
  const { selected, data, source } = useStations();
  return (
    <div className="mx-auto grid max-w-[1440px] grid-cols-1 lg:grid-cols-[18rem_minmax(0,1fr)]">
      {wide ? (
        <aside className="border-r border-rule px-4 py-5 lg:min-h-[calc(100dvh-7.5rem)]">
          <StationRail />
        </aside>
      ) : (
        <div className="border-b border-rule px-4 py-3 sm:px-6">
          <StationPicker />
        </div>
      )}
      <div className="flex min-w-0 flex-col gap-6 px-4 py-5 sm:px-6">
        {data?.length === 0 && (
          <EmptyState title="Este origen todavía no tiene estaciones">
            {source === "broker"
              ? "La ingesta del broker real está lista pero sin conectar. Para conectarla, siga la sección «Broker real» del README. Mientras tanto, elija «Datos de prueba» arriba."
              : "Cargue el conjunto de Montería con el emulador o el importador, como indica el README."}
          </EmptyState>
        )}
        {selected && (
          <>
            <StationHeader station={selected} />
            <div className="flex flex-wrap items-center justify-between gap-3 border-y border-rule py-3">
              <RangeControl />
              <p className="text-body-sm text-ink-3">Horas en {TIME_ZONE_LABEL}</p>
            </div>
            <ReadingsSheet />
            <TimeSeries />
          </>
        )}
      </div>
    </div>
  );
}
