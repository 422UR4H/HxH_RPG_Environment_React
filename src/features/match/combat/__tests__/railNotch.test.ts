import { describe, it, expect } from "vitest";
import { notchPath } from "../railNotch";

describe("notchPath", () => {
  it("draws the approved U notch in a single path, centered on the bar", () => {
    expect(notchPath(328, 66)).toBe(
      "M0,0 H121 Q133,0 133,10 A31,31 0 0 0 195,10 Q195,0 207,0 H328 V66 H0 Z",
    );
  });
});
