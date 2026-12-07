import type { z } from "zod";

/** Base del API: mismo origen `/api` (proxy de Vite o nginx), o `VITE_API_URL`. */
export function apiBase(): string {
  const configured = import.meta.env.VITE_API_URL as string | undefined;
  return (configured && configured.length > 0 ? configured : "/api").replace(/\/+$/, "");
}

/** URL del WebSocket correspondiente a la base del API. */
export function wsUrl(path: string, params: Record<string, string>): string {
  const base = apiBase();
  const absolute = /^https?:\/\//.test(base)
    ? new URL(base)
    : new URL(base, window.location.origin);
  absolute.protocol = absolute.protocol === "https:" ? "wss:" : "ws:";
  absolute.pathname = `${absolute.pathname.replace(/\/+$/, "")}${path}`;
  absolute.search = new URLSearchParams(params).toString();
  return absolute.toString();
}

export class ApiError extends Error {
  readonly status: number | null;
  constructor(message: string, status: number | null = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export type QueryParams = Record<string, string | number | undefined | null>;

export function buildUrl(path: string, params: QueryParams = {}): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") search.set(key, String(value));
  }
  const query = search.toString();
  return `${apiBase()}${path}${query ? `?${query}` : ""}`;
}

/** GET + validación con zod: una respuesta con forma inesperada es un error, no datos. */
export async function getJson<S extends z.ZodType>(
  path: string,
  schema: S,
  params: QueryParams = {},
  signal?: AbortSignal,
): Promise<z.infer<S>> {
  let response: Response;
  try {
    response = await fetch(buildUrl(path, params), { signal, headers: { Accept: "application/json" } });
  } catch (cause) {
    if (cause instanceof DOMException && cause.name === "AbortError") throw cause;
    throw new ApiError("No fue posible conectar con el servicio.");
  }
  if (!response.ok) {
    throw new ApiError(`El servicio respondió con el código ${response.status}.`, response.status);
  }
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new ApiError("La respuesta del servicio no es JSON válido.", response.status);
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    throw new ApiError("La respuesta del servicio no tiene el formato esperado.", response.status);
  }
  return parsed.data;
}
