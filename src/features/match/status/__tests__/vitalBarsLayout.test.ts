import { describe, expect, it } from "vitest";
import { vitalBarsLayout } from "../vitalBarsLayout";

describe("vitalBarsLayout", () => {
  it.each([
    [20, 32, 5, 2],
    [70, 112, 13, 4],
    [180, 288, 32, 10],
  ])("radius %i gives width %i, thickness %i, gap %i", (radius, width, thickness, gap) => {
    expect(vitalBarsLayout(radius)).toMatchObject({ width, thickness, gap });
  });
});
