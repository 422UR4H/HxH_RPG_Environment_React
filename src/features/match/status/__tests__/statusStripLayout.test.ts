import { describe, expect, it } from "vitest";
import { statusStripLayout } from "../statusStripLayout";

describe("statusStripLayout", () => {
  it.each([
    [14, 20, 1],
    [55, 20, 1],
    [100, 36, 1.8],
    [180, 65, 3.25],
  ])("radius %i gives chip %i and scale %f", (radius, chip, scale) => {
    expect(statusStripLayout(radius)).toMatchObject({ chip, scale });
  });

  it.each([
    [36, 1], [54, 1], [55, 2], [77, 2], [78, 3], [100, 3], [101, 4], [160, 4],
  ])("allows the same number of slots at diameter %i for all neighbors", (diameter, limit) => {
    expect(statusStripLayout(diameter / 2).limit).toBe(limit);
  });

  it.each([8, 19, 20, 27.5])("keeps even the skull inside a tiny cell of diameter %f", (diameter) => {
    const { limit, scale } = statusStripLayout(diameter / 2);
    expect(limit).toBe(1);
    expect(26 * scale + 2).toBeLessThanOrEqual(diameter);
  });
});
