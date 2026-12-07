/** Toda la interfaz muestra horas en America/Bogota (UTC−5, sin horario de verano). */
export const DISPLAY_TIME_ZONE = "America/Bogota";
export const TIME_ZONE_LABEL = "hora de Bogotá (UTC−5)";

const partsFormatter = new Intl.DateTimeFormat("es-CO", {
  timeZone: DISPLAY_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

function partsOf(date: Date): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of partsFormatter.formatToParts(date)) out[part.type] = part.value;
  return out;
}

function toDate(input: string | number | Date): Date | null {
  const date = input instanceof Date ? input : new Date(input);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** `2026-12-07 14:05:09` en hora de Bogotá. */
export function formatDateTime(input: string | number | Date | null | undefined): string {
  if (input === null || input === undefined) return "—";
  const date = toDate(input);
  if (!date) return "—";
  const p = partsOf(date);
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}:${p.second}`;
}

/** `2026-12-07 14:05` (sin segundos), para tarjetas y ejes. */
export function formatDateTimeShort(input: string | number | Date | null | undefined): string {
  const full = formatDateTime(input);
  return full === "—" ? full : full.slice(0, 16);
}

const axisFormatter = new Intl.DateTimeFormat("es-CO", {
  timeZone: DISPLAY_TIME_ZONE,
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

const axisDayFormatter = new Intl.DateTimeFormat("es-CO", {
  timeZone: DISPLAY_TIME_ZONE,
  day: "2-digit",
  month: "short",
  year: "2-digit",
});

export function formatAxisTick(ms: number, spanMs: number): string {
  return spanMs > 3 * 86_400_000 ? axisDayFormatter.format(ms) : axisFormatter.format(ms);
}

const relative = new Intl.RelativeTimeFormat("es", { numeric: "auto" });

/** «hace 5 min», «hace 3 h», «hace 2 días». */
export function formatRelative(input: string | number | Date | null | undefined, now: number): string {
  if (input === null || input === undefined) return "sin registro";
  const date = toDate(input);
  if (!date) return "sin registro";
  const diffSeconds = Math.round((date.getTime() - now) / 1000);
  const abs = Math.abs(diffSeconds);
  if (abs < 45) return "hace un momento";
  if (abs < 3600) return relative.format(Math.round(diffSeconds / 60), "minute");
  if (abs < 86_400) return relative.format(Math.round(diffSeconds / 3600), "hour");
  if (abs < 86_400 * 60) return relative.format(Math.round(diffSeconds / 86_400), "day");
  return relative.format(Math.round(diffSeconds / (86_400 * 30)), "month");
}
