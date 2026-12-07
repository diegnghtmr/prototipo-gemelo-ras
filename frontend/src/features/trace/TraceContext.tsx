import { createContext, use, useRef, useState, type ReactNode } from "react";
import { MessageSheet } from "./MessageSheet";

export interface TraceTarget {
  messageId: number;
  /** Clave de la lectura que se quiere ver resaltada dentro del original. */
  highlight?: string;
}

interface TraceValue {
  open: (target: TraceTarget) => void;
}

const TraceContext = createContext<TraceValue | null>(null);

/** Traza del dato: cualquier vista puede abrir el mensaje original de una lectura o de un mensaje. */
export function TraceProvider({ children }: { children: ReactNode }) {
  const [target, setTarget] = useState<TraceTarget | null>(null);
  // El panel se abre sin un Dialog.Trigger: se recuerda quién lo abrió para devolverle el foco.
  const opener = useRef<HTMLElement | null>(null);
  const open = (next: TraceTarget) => {
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setTarget(next);
  };
  return (
    <TraceContext value={{ open }}>
      {children}
      <MessageSheet target={target} onClose={() => setTarget(null)} returnFocusTo={opener} />
    </TraceContext>
  );
}

export function useTrace(): TraceValue {
  const value = use(TraceContext);
  if (!value) throw new Error("useTrace debe usarse dentro de TraceProvider");
  return value;
}
