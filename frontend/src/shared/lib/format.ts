const numberFormatter = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 2 });

export function formatValue(value: number): string {
  return numberFormatter.format(value);
}

/** Unidad legible: vacía se omite (pH no tiene unidad). */
export function withUnit(text: string, unit: string): string {
  return unit ? `${text} ${unit}` : text;
}
