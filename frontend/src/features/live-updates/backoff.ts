const BASE_MS = 1_000;
const MAX_MS = 30_000;

/** Espera exponencial con jitter (50 %–100 %) antes del intento `attempt` (1, 2, 3…). */
export function backoffDelay(attempt: number, random: () => number = Math.random): number {
  const ceiling = Math.min(MAX_MS, BASE_MS * 2 ** Math.max(0, attempt - 1));
  return Math.round(ceiling * (0.5 + random() / 2));
}
