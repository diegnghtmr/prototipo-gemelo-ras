import { describe, expect, it } from "vitest";
import { formatDateTime, formatDateTimeShort, formatRelative } from "./time";

describe("formato de horas en America/Bogota", () => {
  it("convierte UTC a UTC−5", () => {
    expect(formatDateTime("2026-12-07T19:00:00Z")).toBe("2026-12-07 14:00:00");
  });

  it("cruza al día anterior cuando corresponde", () => {
    expect(formatDateTime("2026-01-01T03:30:15Z")).toBe("2025-12-31 22:30:15");
  });

  it("no depende de la zona del equipo ni aplica horario de verano", () => {
    expect(formatDateTime("2024-07-01T05:00:00Z")).toBe("2024-07-01 00:00:00");
    expect(formatDateTime("2024-01-01T05:00:00Z")).toBe("2024-01-01 00:00:00");
  });

  it("omite los segundos en el formato corto", () => {
    expect(formatDateTimeShort("2026-12-07T19:05:09Z")).toBe("2026-12-07 14:05");
  });

  it("devuelve una raya cuando no hay hora o no es válida", () => {
    expect(formatDateTime(null)).toBe("—");
    expect(formatDateTime("no es una fecha")).toBe("—");
  });

  it("expresa la antigüedad en español", () => {
    const now = Date.parse("2026-12-07T19:00:00Z");
    expect(formatRelative("2026-12-07T18:55:00Z", now)).toBe("hace 5 minutos");
    expect(formatRelative("2026-12-07T16:00:00Z", now)).toBe("hace 3 horas");
    expect(formatRelative(null, now)).toBe("sin registro");
  });
});
