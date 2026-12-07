import { describe, expect, it } from "vitest";
import { healthSchema, latestReadingSchema, messageSchema, seriesSchema, stationSchema } from "./schemas";

describe("validación de respuestas del API", () => {
  it("acepta una estación con el contrato y normaliza campos opcionales", () => {
    const station = stationSchema.parse({
      key: "Tebaida/1",
      source: "broker",
      productive_unit: 1,
      pond: "2",
      topic: null,
      first_seen: null,
      last_seen: "2026-12-07T19:00:00Z",
      configured: false,
    });
    expect(station.productive_unit).toBe("1");
    expect(station.topic).toBe("");
    expect(station.first_seen).toBeNull();
  });

  it("rechaza una estación sin el indicador configured", () => {
    const result = stationSchema.safeParse({ key: "a", source: "broker", productive_unit: "x", pond: "1" });
    expect(result.success).toBe(false);
  });

  it("rechaza un origen desconocido", () => {
    const result = stationSchema.safeParse({
      key: "a",
      source: "otro",
      productive_unit: "x",
      pond: "1",
      configured: true,
    });
    expect(result.success).toBe(false);
  });

  it("rechaza un valor de lectura que no es número ni nulo", () => {
    const result = latestReadingSchema.safeParse({
      station_key: "a",
      variable: "oxd",
      value: "6.4",
      unit: "mg/L",
      time: "2026-12-07T19:00:00Z",
    });
    expect(result.success).toBe(false);
  });

  it("rechaza una hora sin zona horaria", () => {
    const result = seriesSchema.safeParse({
      variable: "oxd",
      unit: "mg/L",
      points: [{ time: "2026-12-07 14:00:00", value: 5 }],
    });
    expect(result.success).toBe(false);
  });

  it("rechaza un estado de mensaje fuera de valid y quarantine", () => {
    const result = messageSchema.safeParse({
      id: 1,
      received_at: "2026-12-07T19:00:00Z",
      topic: "t",
      payload: "{}",
      status: "pending",
      error: null,
    });
    expect(result.success).toBe(false);
  });

  it("acepta el estado de salud tal como lo responde el backend real", () => {
    const result = healthSchema.safeParse({
      status: "ok",
      db: true,
      sources: {
        broker: { connected: false, last_message_at: null },
        prueba: { connected: true, last_message_at: "2026-12-07T20:45:44.701071Z" },
      },
    });
    expect(result.success).toBe(true);
  });
});
