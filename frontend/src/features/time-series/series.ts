import type { SeriesPoint } from "@/shared/api/schemas";

export const RANGE = {
  DAY: "24h",
  WEEK: "7d",
  MONTH: "30d",
  ALL: "all",
} as const;

export type RangeId = (typeof RANGE)[keyof typeof RANGE];

export interface RangeOption {
  id: RangeId;
  label: string;
  /** Duración en ms; `null` = todo el historial. */
  ms: number | null;
}

const DAY_MS = 86_400_000;

export const RANGE_OPTIONS: readonly RangeOption[] = [
  { id: RANGE.DAY, label: "24 h", ms: DAY_MS },
  { id: RANGE.WEEK, label: "7 días", ms: 7 * DAY_MS },
  { id: RANGE.MONTH, label: "30 días", ms: 30 * DAY_MS },
  { id: RANGE.ALL, label: "Todo", ms: null },
];

/** Agrupación que pide el API según la longitud de la ventana (formato `15m|1h|1d`). */
export function bucketFor(windowMs: number): string | null {
  if (windowMs <= 2 * DAY_MS) return null;
  if (windowMs <= 14 * DAY_MS) return "1h";
  if (windowMs <= 60 * DAY_MS) return "6h";
  return "1d";
}

export interface RangeWindow {
  from: string | null;
  to: string | null;
  bucket: string | null;
}

/**
 * Ventana anclada al dato más reciente disponible (no a «ahora»), de modo que
 * los datos de prueba de 2024 se vean con cualquier preajuste.
 */
export function windowFor(range: RangeOption, anchorMs: number, historyMs: number | null): RangeWindow {
  if (range.ms === null) {
    return { from: null, to: null, bucket: bucketFor(historyMs ?? 365 * DAY_MS) };
  }
  const to = anchorMs + 60_000;
  return {
    from: new Date(anchorMs - range.ms).toISOString(),
    to: new Date(to).toISOString(),
    bucket: bucketFor(range.ms),
  };
}

/** Rango por defecto: 24 h si hay datos de hoy; si los datos son viejos, todo el historial. */
export function defaultRange(anchorMs: number | null, now: number): RangeId {
  return anchorMs !== null && now - anchorMs <= 2 * DAY_MS ? RANGE.DAY : RANGE.ALL;
}

export interface ChartPoint {
  t: number;
  v: number | null;
}

/**
 * Convierte puntos del API en puntos de gráfico e inserta un `null` donde falta
 * información (más de 1,5 veces el intervalo típico), para que la línea se corte
 * y no se dibuje una recta que sugiera datos inexistentes.
 */
export function toChartPoints(points: readonly SeriesPoint[]): ChartPoint[] {
  const sorted = points
    .map((p) => ({ t: new Date(p.time).getTime(), v: p.value }))
    .filter((p) => !Number.isNaN(p.t))
    .sort((a, b) => a.t - b.t);
  if (sorted.length < 3) return sorted;
  const deltas = sorted.slice(1).map((p, i) => p.t - sorted[i]!.t).sort((a, b) => a - b);
  const typical = deltas[Math.floor(deltas.length / 2)] ?? 0;
  if (typical <= 0) return sorted;
  const out: ChartPoint[] = [];
  sorted.forEach((point, i) => {
    const prev = sorted[i - 1];
    if (prev && point.t - prev.t > typical * 1.5) out.push({ t: prev.t + typical, v: null });
    out.push(point);
  });
  return out;
}

export interface SeriesSummary {
  count: number;
  min: number;
  max: number;
  last: number;
  firstTime: number;
  lastTime: number;
}

export function summarize(points: readonly ChartPoint[]): SeriesSummary | null {
  const real = points.filter((p): p is { t: number; v: number } => p.v !== null);
  if (real.length === 0) return null;
  const values = real.map((p) => p.v);
  const first = real[0]!;
  const last = real[real.length - 1]!;
  return {
    count: real.length,
    min: Math.min(...values),
    max: Math.max(...values),
    last: last.v,
    firstTime: first.t,
    lastTime: last.t,
  };
}

/**
 * Marcas del eje vertical en pasos limpios (1, 2 o 5 por potencia de diez), unas cuatro,
 * que cubren los datos. Si todos los valores son iguales, se abre medio punto a cada lado.
 */
export function niceTicks(min: number, max: number): number[] {
  const [lo0, hi0] = min === max ? [min - 0.5, max + 0.5] : [min, max];
  const raw = (hi0 - lo0) / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const norm = raw / mag;
  const step = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10) * mag;
  const decimals = Math.max(0, -Math.floor(Math.log10(step)) + 1);
  const lo = Math.floor(lo0 / step) * step;
  const hi = Math.ceil(hi0 / step) * step;
  const ticks: number[] = [];
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Number(v.toFixed(decimals)));
  return ticks;
}
