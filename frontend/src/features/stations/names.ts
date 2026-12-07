import type { Station } from "@/shared/api/schemas";

/** Sitio según el tópico (`ES/<sitio>/<unidad>/MED/LECTURA`); vacío si el tópico no lo trae. */
export function siteOf(station: Pick<Station, "topic">): string {
  const parts = station.topic.split("/");
  return parts.length >= 2 ? (parts[1] ?? "") : "";
}

/** «Estanque 1»: lo que el piscicultor reconoce. */
export function stationName(station: Pick<Station, "pond">): string {
  return `Estanque ${station.pond}`;
}

/** «Tebaida, unidad productiva 1»: distingue estanques con el mismo número. */
export function stationPlace(station: Pick<Station, "topic" | "productive_unit">): string {
  const site = siteOf(station);
  const unit = `unidad productiva ${station.productive_unit}`;
  return site ? `${site}, ${unit}` : unit.charAt(0).toUpperCase() + unit.slice(1);
}
