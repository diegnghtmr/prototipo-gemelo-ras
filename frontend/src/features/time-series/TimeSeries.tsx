import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { CartesianGrid, Line, LineChart, Tooltip, XAxis, YAxis } from "recharts";
import { seriesQuery } from "@/shared/api/queries";
import { Region } from "@/shared/components/Region";
import { Segmented } from "@/shared/components/Segmented";
import { EmptyState, ErrorState } from "@/shared/components/StateBlock";
import { ChartContainer, type ChartConfig } from "@/shared/components/ui/chart";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { formatValue, withUnit } from "@/shared/lib/format";
import { formatAxisTick, formatDateTime, formatDateTimeShort } from "@/shared/lib/time";
import { cn } from "@/shared/lib/utils";
import { useLive } from "@/features/live-updates";
import { useSelection } from "@/features/source";
import { useStations } from "@/features/stations";
import { useStationVariables } from "@/features/variables";
import { niceTicks, summarize, toChartPoints, type ChartPoint } from "./series";
import { useRangeWindow } from "./useRangeWindow";

type Mode = "chart" | "table";

/** Serie de la variable elegida en el rango: gráfico de línea o su tabla equivalente. */
export function TimeSeries() {
  const { source } = useSelection();
  const { selected } = useStations();
  const { chosen } = useStationVariables();
  const { refetchInterval } = useLive();
  const { window } = useRangeWindow();
  const [mode, setMode] = useState<Mode>("chart");

  const series = useQuery({
    ...seriesQuery(
      { source, station: selected?.key, variable: chosen?.key ?? "", ...window },
      refetchInterval,
    ),
    enabled: selected !== undefined && chosen !== undefined,
    placeholderData: keepPreviousData,
  });

  if (!selected || !chosen) return null;

  const points = series.data ? toChartPoints(series.data.points) : [];
  const summary = summarize(points);
  const unit = series.data?.unit || chosen.unit;
  const title = `${chosen.name} en el rango`;
  // Al recargar se conserva el dibujo anterior atenuado: sin parpadeo ni salto (dataviz).
  const stale = series.isFetching && series.isPlaceholderData;

  return (
    <Region
      id="time-series"
      title={
        <>
          {title}
          {unit && <span className="font-normal text-ink-3"> ({unit})</span>}
        </>
      }
      meta={
        summary
          ? `${summary.count.toLocaleString("es-CO")} lecturas del ${formatDateTimeShort(summary.firstTime)} al ${formatDateTimeShort(summary.lastTime)}`
          : undefined
      }
      actions={
        <Segmented<Mode>
          label="Forma de ver la serie"
          value={mode}
          onChange={setMode}
          options={[
            { value: "chart", label: "Gráfico" },
            { value: "table", label: "Tabla" },
          ]}
        />
      }
    >
      {series.isError && <ErrorState title="No se pudo cargar la serie" onRetry={() => void series.refetch()} />}
      {!series.isError && series.isPending && series.fetchStatus !== "idle" && (
        <Skeleton className="h-72 w-full" aria-label="Cargando la serie" />
      )}
      {!series.isError && series.data && !summary && (
        <EmptyState title="Sin lecturas en este rango">
          {chosen.name} no tiene lecturas en el rango elegido para esta estación. Elija «Todo» para ver el historial completo.
        </EmptyState>
      )}
      {!series.isError && summary && (
        <div className={cn("transition-opacity duration-150", stale && "opacity-50")} aria-busy={stale || undefined}>
          {mode === "chart" ? (
            <SeriesChart points={points} name={chosen.name} unit={unit} span={summary.lastTime - summary.firstTime} ticks={niceTicks(summary.min, summary.max)} />
          ) : (
            <SeriesTable points={points} name={chosen.name} unit={unit} />
          )}
        </div>
      )}
    </Region>
  );
}

const CONFIG: ChartConfig = { v: { label: "Valor", color: "var(--series)" } };

function SeriesChart({ points, name, unit, span, ticks }: { points: ChartPoint[]; name: string; unit: string; span: number; ticks: number[] }) {
  return (
    <ChartContainer
      config={CONFIG}
      className="aspect-auto h-72 w-full [&_.recharts-cartesian-axis-tick_text]:fill-ink-3"
      role="img"
      aria-label={`Gráfico de línea de ${name}${unit ? ` en ${unit}` : ""}. Los mismos valores están en la vista de tabla.`}
    >
      <LineChart data={points} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--rule)" strokeWidth={1} />
        <XAxis
          dataKey="t"
          type="number"
          scale="time"
          domain={["dataMin", "dataMax"]}
          tickFormatter={(ms: number) => formatAxisTick(ms, span)}
          tickMargin={8}
          minTickGap={56}
          tickLine={false}
          axisLine={{ stroke: "var(--rule-strong)" }}
          fontSize={13}
        />
        <YAxis
          width={52}
          domain={[ticks[0]!, ticks[ticks.length - 1]!]}
          ticks={ticks}
          interval={0}
          tickFormatter={(v: number) => formatValue(v)}
          tickLine={false}
          axisLine={false}
          tickMargin={6}
          fontSize={13}
        />
        <Tooltip
          cursor={{ stroke: "var(--ink-3)", strokeWidth: 1 }}
          isAnimationActive={false}
          content={({ active, payload }) => {
            const point = payload?.[0]?.payload as ChartPoint | undefined;
            if (!active || !point || point.v === null) return null;
            return (
              <div className="rounded border border-rule bg-sheet px-2.5 py-1.5 shadow-lift">
                <p className="num text-body-md font-semibold text-ink">{withUnit(formatValue(point.v), unit)}</p>
                <p className="num text-caption text-ink-3">{formatDateTime(point.t)}</p>
              </div>
            );
          }}
        />
        <Line
          dataKey="v"
          type="linear"
          stroke="var(--color-v)"
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
          dot={false}
          activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--sheet)", fill: "var(--series)" }}
          connectNulls={false}
          isAnimationActive={false}
        />
      </LineChart>
    </ChartContainer>
  );
}

function SeriesTable({ points, name, unit }: { points: ChartPoint[]; name: string; unit: string }) {
  const rows = points.filter((p): p is { t: number; v: number } => p.v !== null).reverse();
  return (
    <div className="max-h-96 overflow-auto rounded-md border border-rule">
      <table className="w-full text-body-sm">
        <caption className="sr-only">
          {name}
          {unit ? ` en ${unit}` : ""}, de la más reciente a la más antigua
        </caption>
        <thead className="sticky top-0 bg-inset">
          <tr>
            <th scope="col" className="label-md px-3 py-2 text-left text-ink-2">
              Hora
            </th>
            <th scope="col" className="label-md px-3 py-2 text-right text-ink-2">
              {unit ? `Valor (${unit})` : "Valor"}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((p) => (
            <tr key={p.t} className="border-t border-rule">
              <td className="num px-3 py-1.5 text-ink-2">
                <time dateTime={new Date(p.t).toISOString()}>{formatDateTime(p.t)}</time>
              </td>
              <td className="num px-3 py-1.5 text-right text-ink">{formatValue(p.v)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
