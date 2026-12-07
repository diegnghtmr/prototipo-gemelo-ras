import { http, HttpResponse, ws } from "msw";
import { sourceSchema, type Source } from "@/shared/api/schemas";
import {
  brokerSeries,
  healthFor,
  latestFor,
  messageById,
  messagesFor,
  pruebaSeries,
  stationsFor,
  summaryFor,
  variables,
  type MockPoint,
} from "./fixtures";

function sourceOf(url: URL): Source {
  const parsed = sourceSchema.safeParse(url.searchParams.get("source"));
  return parsed.success ? parsed.data : "broker";
}

function filterRange(points: MockPoint[], from: string | null, to: string | null): MockPoint[] {
  const f = from ? Date.parse(from) : -Infinity;
  const t = to ? Date.parse(to) : Infinity;
  return points.filter((p) => {
    const ms = Date.parse(p.time);
    return ms >= f && ms <= t;
  });
}

const BUCKET_UNITS: Record<string, number> = { s: 1_000, m: 60_000, h: 3_600_000, d: 86_400_000 };

/** Promedia por intervalo (como time_bucket); el valor de «time» es el inicio del intervalo. */
function bucketize(points: MockPoint[], bucket: string | null): MockPoint[] {
  const match = bucket ? /^(\d+)([smhd])$/.exec(bucket) : null;
  if (!match) return points;
  const size = Number(match[1]) * (BUCKET_UNITS[match[2]!] ?? 1);
  const groups = new Map<number, number[]>();
  for (const p of points) {
    const slot = Math.floor(Date.parse(p.time) / size) * size;
    groups.set(slot, [...(groups.get(slot) ?? []), p.value]);
  }
  return [...groups.entries()].map(([slot, values]) => ({
    time: new Date(slot).toISOString(),
    value: Number((values.reduce((a, b) => a + b, 0) / values.length).toFixed(2)),
  }));
}

export const handlers = [
  http.get("*/api/health", () => HttpResponse.json(healthFor())),
  http.get("*/api/variables", () => HttpResponse.json(variables)),
  http.get("*/api/stations", ({ request }) =>
    HttpResponse.json(stationsFor(sourceOf(new URL(request.url)))),
  ),
  http.get("*/api/readings/latest", ({ request }) => {
    const url = new URL(request.url);
    return HttpResponse.json(latestFor(sourceOf(url), url.searchParams.get("station")));
  }),
  http.get("*/api/readings", ({ request }) => {
    const url = new URL(request.url);
    const source = sourceOf(url);
    const variable = url.searchParams.get("variable") ?? "oxd";
    const known = variables.find((v) => v.key === variable);
    // Coherencia con la planilla: una estación solo tiene serie de lo que alguna vez reportó.
    const station = url.searchParams.get("station");
    const reported = latestFor(source, station).some((r) => r.variable === variable);
    const all = !reported ? [] : source === "prueba" ? pruebaSeries(variable) : brokerSeries(variable);
    const points = bucketize(
      filterRange(all, url.searchParams.get("from"), url.searchParams.get("to")),
      url.searchParams.get("bucket"),
    );
    return HttpResponse.json({ variable, unit: known?.unit ?? "", points });
  }),
  http.get("*/api/summary", ({ request }) => HttpResponse.json(summaryFor(sourceOf(new URL(request.url))))),
  http.get("*/api/messages/:id", ({ params }) => {
    const found = messageById(Number(params.id));
    return found ? HttpResponse.json(found) : HttpResponse.json({ detail: "Message not found" }, { status: 404 });
  }),
  http.get("*/api/messages", ({ request }) => {
    const url = new URL(request.url);
    const status = url.searchParams.get("status");
    const rows = messagesFor(sourceOf(url)).filter((m) => !status || m.status === status);
    return HttpResponse.json(rows.slice(0, Number(url.searchParams.get("limit") ?? 50)));
  }),
];

/** WebSocket simulado: empuja una lectura cada 20 s para el origen conectado. */
const liveSocket = ws.link("*/api/ws");

export const wsHandlers = [
  liveSocket.addEventListener("connection", ({ client }) => {
    const timer = setInterval(() => {
      client.send(
        JSON.stringify({
          type: "reading",
          data: { station_key: "broker:Tebaida/1/1", variable: "oxd", value: 6.4, unit: "mg/L", time: new Date().toISOString() },
        }),
      );
    }, 20_000);
    client.addEventListener("close", () => clearInterval(timer));
  }),
];
