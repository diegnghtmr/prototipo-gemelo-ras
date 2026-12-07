import { describe, expect, it } from "vitest";
import { FRESHNESS, freshnessOf } from "./freshness";

const now = Date.parse("2026-12-07T19:00:00Z");
const ago = (ms: number) => new Date(now - ms).toISOString();

describe("frescura de la última lectura", () => {
  it("sin lectura es «sin datos»", () => {
    expect(freshnessOf(null, now, "broker")).toBe(FRESHNESS.NO_DATA);
  });

  it("hasta 10 minutos es reciente", () => {
    expect(freshnessOf(ago(2 * 60_000), now, "broker")).toBe(FRESHNESS.FRESH);
    expect(freshnessOf(ago(10 * 60_000), now, "broker")).toBe(FRESHNESS.FRESH);
  });

  it("entre 10 minutos y 24 horas es con retraso", () => {
    expect(freshnessOf(ago(3 * 3_600_000), now, "broker")).toBe(FRESHNESS.DELAYED);
  });

  it("más de 24 horas es sin datos recientes", () => {
    expect(freshnessOf(ago(25 * 3_600_000), now, "broker")).toBe(FRESHNESS.NO_DATA);
  });

  it("los datos de prueba son históricos, no se juzgan contra el reloj", () => {
    expect(freshnessOf("2024-12-31T23:00:00Z", now, "prueba")).toBe(FRESHNESS.HISTORICAL);
  });
});
