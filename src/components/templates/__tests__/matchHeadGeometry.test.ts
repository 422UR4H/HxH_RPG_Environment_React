import { describe, it, expect } from "vitest";
import { headCircleSize, headOverhang } from "../matchHeadGeometry";

describe("matchHeadGeometry", () => {
  it("scales the circle with the panel width between 104 and 148 px", () => {
    expect(headCircleSize(350)).toBe(104);
    expect(headCircleSize(500)).toBe(120);
    expect(headCircleSize(713)).toBe(148);
  });

  it("covers what rises above the card line at any width", () => {
    expect(headOverhang(350)).toBe(64);
    expect(headOverhang(713)).toBe(Math.ceil((148 * 58) / 104) + 6);
  });
});
