import { describe, expect, it } from "vitest";
import { statusStripLayout } from "../statusStripLayout";

describe("statusStripLayout", () => {
  it.each([
    [10, 20, 1],
    [55, 20, 1],
    [100, 36, 1.8],
    [180, 65, 3.25],
  ])("radius %i gives chip %i and scale %f", (radius, chip, scale) => {
    expect(statusStripLayout(radius)).toEqual({ chip, scale });
  });
});
