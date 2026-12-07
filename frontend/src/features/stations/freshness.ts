import { SOURCE, type Source } from "@/shared/api/schemas";

export const FRESHNESS = {
  FRESH: "fresh",
  DELAYED: "delayed",
  NO_DATA: "no-data",
  HISTORICAL: "historical",
} as const;

export type Freshness = (typeof FRESHNESS)[keyof typeof FRESHNESS];

export const FRESH_WINDOW_MS = 10 * 60_000;
export const DELAYED_WINDOW_MS = 24 * 3_600_000;

/**
 * Frescura de la última lectura.
 * - Sin lectura, o con más de 24 h de antigüedad: sin datos recientes.
 * - Hasta 10 min: reciente. Entre 10 min y 24 h: con retraso.
 * - Datos de prueba: son históricos por construcción; no se juzgan contra el reloj.
 */
export function freshnessOf(lastSeen: string | null, now: number, source: Source): Freshness {
  if (lastSeen === null) return FRESHNESS.NO_DATA;
  if (source === SOURCE.PRUEBA) return FRESHNESS.HISTORICAL;
  const age = now - new Date(lastSeen).getTime();
  if (Number.isNaN(age) || age > DELAYED_WINDOW_MS) return FRESHNESS.NO_DATA;
  return age <= FRESH_WINDOW_MS ? FRESHNESS.FRESH : FRESHNESS.DELAYED;
}

export const FRESHNESS_LABEL: Record<Freshness, string> = {
  [FRESHNESS.FRESH]: "Reciente",
  [FRESHNESS.DELAYED]: "Con retraso",
  [FRESHNESS.NO_DATA]: "Sin datos recientes",
  [FRESHNESS.HISTORICAL]: "Histórico",
};

export const FRESHNESS_HINT: Record<Freshness, string> = {
  [FRESHNESS.FRESH]: "Última lectura hace menos de 10 minutos",
  [FRESHNESS.DELAYED]: "Última lectura hace entre 10 minutos y 24 horas",
  [FRESHNESS.NO_DATA]: "Sin lecturas, o la última tiene más de 24 horas",
  [FRESHNESS.HISTORICAL]: "Datos de prueba: no se comparan con la hora actual",
};
