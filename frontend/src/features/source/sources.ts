import { SOURCE, type Source } from "@/shared/api/schemas";

export interface SourceOption {
  id: Source;
  label: string;
  /** Aviso fijo bajo el encabezado: nunca se mezclan orígenes sin decirlo. */
  notice: string;
}

/** En la demostración pública (modo `mock`) el «broker real» también es simulado, y se dice. */
const DEMO = import.meta.env.MODE === "mock";

export const SOURCE_OPTIONS: readonly SourceOption[] = [
  {
    id: SOURCE.BROKER,
    label: "Broker real",
    notice: DEMO
      ? "Simulación de las lecturas que llegarían del broker MQTT real de la plataforma."
      : "Lecturas recibidas del broker MQTT real de la plataforma.",
  },
  {
    id: SOURCE.PRUEBA,
    label: "Datos de prueba",
    notice: DEMO
      ? "Simulación con la forma de los datos de prueba de Montería (2024). No son del cultivo."
      : "Datos de prueba externos (Montería, 2024). No son del cultivo ni sirven para calibrar el modelo.",
  },
];

export function sourceOption(id: Source): SourceOption {
  return SOURCE_OPTIONS.find((o) => o.id === id) ?? SOURCE_OPTIONS[0]!;
}

const STORAGE_KEY = "gemelo-ras:source";

export function readStoredSource(): Source {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === SOURCE.BROKER || stored === SOURCE.PRUEBA) return stored;
  } catch {
    /* almacenamiento no disponible */
  }
  return SOURCE.BROKER;
}

export function storeSource(source: Source): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, source);
  } catch {
    /* almacenamiento no disponible */
  }
}
