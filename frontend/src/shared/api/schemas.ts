import { z } from "zod";

export const SOURCE = {
  BROKER: "broker",
  PRUEBA: "prueba",
} as const;

export type Source = (typeof SOURCE)[keyof typeof SOURCE];
export const sourceSchema = z.enum([SOURCE.BROKER, SOURCE.PRUEBA]);

/** ISO 8601 con zona (el API entrega UTC). Se rechaza cualquier otra cosa. */
const isoTime = z.iso.datetime({ offset: true });

const sourceHealthSchema = z.object({
  connected: z.boolean(),
  last_message_at: isoTime.nullish().transform((v) => v ?? null),
});

export const healthSchema = z.object({
  status: z.string(),
  db: z.boolean(),
  sources: z.record(z.string(), sourceHealthSchema),
});

export const variableSchema = z.object({
  key: z.string().min(1),
  name: z.string().min(1),
  unit: z.string().nullish().transform((v) => v ?? ""),
  /** `false`: llegó en un mensaje pero no está en el catálogo. Se muestra marcada, no se descarta. */
  known: z.boolean().default(true),
});

export const stationSchema = z.object({
  key: z.string().min(1),
  source: sourceSchema,
  productive_unit: z.coerce.string(),
  pond: z.coerce.string(),
  topic: z.string().nullish().transform((v) => v ?? ""),
  first_seen: isoTime.nullish().transform((v) => v ?? null),
  last_seen: isoTime.nullish().transform((v) => v ?? null),
  configured: z.boolean(),
});

export const latestReadingSchema = z.object({
  station_key: z.string(),
  variable: z.string(),
  value: z.number().nullable(),
  unit: z.string().nullish().transform((v) => v ?? ""),
  time: isoTime,
  received_at: isoTime.nullish().transform((v) => v ?? null),
  /** Mensaje original que produjo la lectura (traza del dato). */
  raw_message_id: z.number().int().nullish().transform((v) => v ?? null),
});

export const seriesPointSchema = z.object({
  time: isoTime,
  value: z.number().nullable(),
});

export const seriesSchema = z.object({
  variable: z.string(),
  unit: z.string().nullish().transform((v) => v ?? ""),
  points: z.array(seriesPointSchema),
});

export const MESSAGE_STATUS = {
  VALID: "valid",
  QUARANTINE: "quarantine",
} as const;

export type MessageStatus = (typeof MESSAGE_STATUS)[keyof typeof MESSAGE_STATUS];

export const messageSchema = z.object({
  id: z.number(),
  received_at: isoTime,
  topic: z.string(),
  payload: z.string(),
  status: z.enum([MESSAGE_STATUS.VALID, MESSAGE_STATUS.QUARANTINE]),
  error: z.string().nullish().transform((v) => v ?? null),
});

export const summarySchema = z.object({
  source: sourceSchema,
  valid_messages: z.number().int().nonnegative(),
  quarantined_messages: z.number().int().nonnegative(),
  readings: z.number().int().nonnegative(),
  stations: z.number().int().nonnegative(),
  first_received_at: isoTime.nullish().transform((v) => v ?? null),
  last_received_at: isoTime.nullish().transform((v) => v ?? null),
});

export const wsEventSchema = z.object({
  type: z.literal("reading"),
  data: z.looseObject({}),
});

export const healthResponse = healthSchema;
export const variablesResponse = z.array(variableSchema);
export const stationsResponse = z.array(stationSchema);
export const latestResponse = z.array(latestReadingSchema);
export const messagesResponse = z.array(messageSchema);

export type Health = z.infer<typeof healthSchema>;
export type Variable = z.infer<typeof variableSchema>;
export type Station = z.infer<typeof stationSchema>;
export type LatestReading = z.infer<typeof latestReadingSchema>;
export type Series = z.infer<typeof seriesSchema>;
export type SeriesPoint = z.infer<typeof seriesPointSchema>;
export type RawMessage = z.infer<typeof messageSchema>;
export type Summary = z.infer<typeof summarySchema>;
