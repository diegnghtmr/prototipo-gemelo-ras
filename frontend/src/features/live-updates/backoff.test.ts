import { describe, expect, it } from "vitest";
import { backoffDelay } from "./backoff";

describe("espera de reconexión", () => {
  it("crece de forma exponencial hasta 30 s", () => {
    const max = () => 1;
    expect(backoffDelay(1, max)).toBe(1_000);
    expect(backoffDelay(2, max)).toBe(2_000);
    expect(backoffDelay(4, max)).toBe(8_000);
    expect(backoffDelay(20, max)).toBe(30_000);
  });

  it("aplica jitter entre 50 % y 100 %", () => {
    expect(backoffDelay(3, () => 0)).toBe(2_000);
  });
});
