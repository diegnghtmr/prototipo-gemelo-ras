import { createContext, use, useState, type ReactNode } from "react";
import type { Source } from "@/shared/api/schemas";
import { readStoredSource, storeSource } from "./sources";

/** Rango temporal elegido; `null` = el de defecto según la antigüedad de los datos. */
export type RangeChoice = "24h" | "7d" | "30d" | "all";

interface SelectionValue {
  source: Source;
  setSource: (source: Source) => void;
  /** Estación elegida explícitamente; `null` = la que se resuelva por defecto. */
  stationChoice: string | null;
  setStationChoice: (key: string | null) => void;
  /** Variable del gráfico; `null` = la primera del catálogo. */
  variableChoice: string | null;
  setVariableChoice: (key: string | null) => void;
  rangeChoice: RangeChoice | null;
  setRangeChoice: (range: RangeChoice | null) => void;
}

const SelectionContext = createContext<SelectionValue | null>(null);

export function SelectionProvider({ children, initialSource }: { children: ReactNode; initialSource?: Source }) {
  const [source, setSourceState] = useState<Source>(() => initialSource ?? readStoredSource());
  const [stationChoice, setStationChoice] = useState<string | null>(null);
  const [variableChoice, setVariableChoice] = useState<string | null>(null);
  const [rangeChoice, setRangeChoice] = useState<RangeChoice | null>(null);

  // Cambiar de origen cambia de mundo: estación y rango vuelven a su valor por defecto.
  const setSource = (next: Source) => {
    setSourceState(next);
    setStationChoice(null);
    setRangeChoice(null);
    storeSource(next);
  };

  return (
    <SelectionContext
      value={{ source, setSource, stationChoice, setStationChoice, variableChoice, setVariableChoice, rangeChoice, setRangeChoice }}
    >
      {children}
    </SelectionContext>
  );
}

export function useSelection(): SelectionValue {
  const value = use(SelectionContext);
  if (!value) throw new Error("useSelection debe usarse dentro de SelectionProvider");
  return value;
}
