import { queryOptions } from "@tanstack/react-query";
import { getJson } from "./client";
import {
  healthResponse,
  latestResponse,
  messageSchema,
  messagesResponse,
  seriesSchema,
  stationsResponse,
  summarySchema,
  variablesResponse,
  type MessageStatus,
  type Source,
} from "./schemas";

export const queryKeys = {
  all: ["api"] as const,
  health: () => ["api", "health"] as const,
  variables: () => ["api", "variables"] as const,
  stations: (source: Source) => ["api", "stations", source] as const,
  latest: (source: Source, station: string | undefined) => ["api", "latest", source, station ?? "*"] as const,
  series: (source: Source, station: string | undefined, variable: string, from: string | null, to: string | null, bucket: string | null) =>
    ["api", "series", source, station ?? "*", variable, from, to, bucket] as const,
  messages: (source: Source, status: MessageStatus | "all") => ["api", "messages", source, status] as const,
  message: (id: number) => ["api", "message", id] as const,
  summary: (source: Source) => ["api", "summary", source] as const,
};

export const healthQuery = (refetchInterval: number | false = 15_000) =>
  queryOptions({
    queryKey: queryKeys.health(),
    queryFn: ({ signal }) => getJson("/health", healthResponse, {}, signal),
    refetchInterval,
  });

export const variablesQuery = () =>
  queryOptions({
    queryKey: queryKeys.variables(),
    queryFn: ({ signal }) => getJson("/variables", variablesResponse, {}, signal),
    staleTime: 10 * 60_000,
  });

export const stationsQuery = (source: Source, refetchInterval: number | false) =>
  queryOptions({
    queryKey: queryKeys.stations(source),
    queryFn: ({ signal }) => getJson("/stations", stationsResponse, { source }, signal),
    refetchInterval,
  });

export const latestQuery = (source: Source, station: string | undefined, refetchInterval: number | false) =>
  queryOptions({
    queryKey: queryKeys.latest(source, station),
    queryFn: ({ signal }) => getJson("/readings/latest", latestResponse, { source, station }, signal),
    refetchInterval,
  });

export interface SeriesRequest {
  source: Source;
  station: string | undefined;
  variable: string;
  from: string | null;
  to: string | null;
  bucket: string | null;
}

export const seriesQuery = (request: SeriesRequest, refetchInterval: number | false) =>
  queryOptions({
    queryKey: queryKeys.series(request.source, request.station, request.variable, request.from, request.to, request.bucket),
    queryFn: ({ signal }) =>
      getJson(
        "/readings",
        seriesSchema,
        {
          source: request.source,
          station: request.station,
          variable: request.variable,
          from: request.from,
          to: request.to,
          bucket: request.bucket,
        },
        signal,
      ),
    refetchInterval,
  });

export const messagesQuery = (source: Source, status: MessageStatus | "all", refetchInterval: number | false) =>
  queryOptions({
    queryKey: queryKeys.messages(source, status),
    queryFn: ({ signal }) =>
      getJson("/messages", messagesResponse, { source, status: status === "all" ? undefined : status, limit: 50 }, signal),
    refetchInterval,
  });


/** Un mensaje guardado no cambia: no se vuelve a pedir mientras esté en caché. */
export const messageQuery = (id: number) =>
  queryOptions({
    queryKey: queryKeys.message(id),
    queryFn: ({ signal }) => getJson(`/messages/${id}`, messageSchema, {}, signal),
    staleTime: Infinity,
  });

export const summaryQuery = (source: Source, refetchInterval: number | false) =>
  queryOptions({
    queryKey: queryKeys.summary(source),
    queryFn: ({ signal }) => getJson("/summary", summarySchema, { source }, signal),
    refetchInterval,
  });
