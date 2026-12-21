import { describe, expect, it } from "vitest";
import { vitalBarsLayout } from "../vitalBarsLayout";

describe("vitalBarsLayout", () => {
  it.each([
    [20, 32, 5, 2],
    [52, 83.2, 7, 3],
    [70, 112, 10, 4],
    [180, 288, 26, 10],
  ])("radius %i gives width %i, thickness %i, gap %i", (radius, width, thickness, gap) => {
    expect(vitalBarsLayout(radius)).toMatchObject({ width, thickness, gap });
  });
});
