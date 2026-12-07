import { describe, expect, it } from "vitest";
import { payloadLines, prettyPayload } from "./payload";

describe("mensaje original", () => {
  it("sangra el JSON y deja tal cual lo que no es JSON", () => {
    expect(prettyPayload('{"a":1}')).toEqual({ text: '{\n  "a": 1\n}', isJson: true });
    expect(prettyPayload("oxd=6.1")).toEqual({ text: "oxd=6.1", isJson: false });
  });

  it("marca solo la línea de la clave rastreada", () => {
    const lines = payloadLines('{"valores":{"oxd":6.4,"oxd_2":1}}', "oxd");
    expect(lines.filter((l) => l.marked).map((l) => l.text.trim())).toEqual(['"oxd": 6.4,']);
  });

  it("no marca nada en un original que no es JSON", () => {
    expect(payloadLines("oxd=6.1", "oxd").some((l) => l.marked)).toBe(false);
  });
});
