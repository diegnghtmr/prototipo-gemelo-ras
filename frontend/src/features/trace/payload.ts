/** JSON con sangría si el original es JSON válido; si no, el texto tal cual. */
export function prettyPayload(payload: string): { text: string; isJson: boolean } {
  try {
    const parsed: unknown = JSON.parse(payload);
    return { text: JSON.stringify(parsed, null, 2), isJson: true };
  } catch {
    return { text: payload, isJson: false };
  }
}

export interface PayloadLine {
  text: string;
  /** La línea trae la clave de la lectura que se está rastreando. */
  marked: boolean;
}

/** Parte el original en líneas y marca la de la clave rastreada (solo si es JSON). */
export function payloadLines(payload: string, highlight?: string): PayloadLine[] {
  const { text, isJson } = prettyPayload(payload);
  const needle = highlight && isJson ? `${JSON.stringify(highlight)}:` : null;
  return text.split("\n").map((line) => ({ text: line, marked: needle !== null && line.trimStart().startsWith(needle) }));
}
