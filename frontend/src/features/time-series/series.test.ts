import { describe, expect, it } from "vitest";
import {
  niceTicks,
  RANGE,
  RANGE_OPTIONS,
  bucketFor,
  defaultRange,
  summarize,
  toChartPoints,
  windowFor,
} from "./series";

const HOUR = 3_600_000;
const point = (hours: number, value: number | null) => ({
  time: new Date(Date.parse("2024-07-01T05:00:00Z") + hours * HOUR).toISOString(),
  value,
});

describe("serie de tiempo", () => {
  it("inserta un nulo donde falta información para cortar la línea", () => {
    const points = [0, 1, 2, 3, 10, 11, 12].map((h) => point(h, 5));
    const chart = toChartPoints(points);
    expect(chart.filter((p) => p.v === null)).toHaveLength(1);
    expect(chart).toHaveLength(8);
  });

  it("no inventa huecos en una serie regular", () => {
    const chart = toChartPoints([0, 1, 2, 3, 4].map((h) => point(h, 5)));
    expect(chart.every((p) => p.v !== null)).toBe(true);
  });

  it("resume solo con lecturas reales y nunca cuenta los huecos como 0", () => {
    const chart = toChartPoints([0, 1, 2, 10, 11, 12].map((h, i) => point(h, 4 + i)));
    const summary = summarize(chart);
    expect(summary).toMatchObject({ count: 6, min: 4, max: 9, last: 9 });
  });

  it("devuelve null cuando no hay ninguna lectura", () => {
    expect(summarize([])).toBeNull();
  });

  it("ancla la ventana al dato más reciente, no a la hora actual", () => {
    const anchor = Date.parse("2024-12-31T23:00:00Z");
    const week = RANGE_OPTIONS.find((r) => r.id === RANGE.WEEK)!;
    const window = windowFor(week, anchor, null);
    expect(Date.parse(window.from!)).toBe(anchor - 7 * 24 * HOUR);
    expect(Date.parse(window.to!)).toBeGreaterThanOrEqual(anchor);
  });

  it("«Todo» no acota fechas", () => {
    const all = RANGE_OPTIONS.find((r) => r.id === RANGE.ALL)!;
    expect(windowFor(all, Date.now(), 180 * 24 * HOUR)).toEqual({ from: null, to: null, bucket: "1d" });
  });

  it("el rango por defecto se adapta a la antigüedad del dato", () => {
    const now = Date.parse("2026-12-07T19:00:00Z");
    expect(defaultRange(now - HOUR, now)).toBe(RANGE.DAY);
    expect(defaultRange(Date.parse("2024-12-31T23:00:00Z"), now)).toBe(RANGE.ALL);
    expect(defaultRange(null, now)).toBe(RANGE.ALL);
  });

  it("elige la agrupación según la longitud de la ventana", () => {
    expect(bucketFor(24 * HOUR)).toBeNull();
    expect(bucketFor(7 * 24 * HOUR)).toBe("1h");
    expect(bucketFor(30 * 24 * HOUR)).toBe("6h");
    expect(bucketFor(200 * 24 * HOUR)).toBe("1d");
  });
});

describe("marcas del eje vertical", () => {
  it("usa pasos limpios (1, 2 o 5 por potencia de diez) que cubren los datos", () => {
    expect(niceTicks(6.34, 7.89)).toEqual([6, 6.5, 7, 7.5, 8]);
    expect(niceTicks(26.5, 28.35)).toEqual([26.5, 27, 27.5, 28, 28.5]);
  });

  it("da un margen cuando todos los valores son iguales", () => {
    expect(niceTicks(29.1, 29.1)).toEqual([28.5, 29, 29.5, 30]);
  });
});
