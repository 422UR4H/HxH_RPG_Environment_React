import { describe, expect, it } from "vitest";
import { joinPt } from "../joinPt";

describe("joinPt", () => {
  it("returns an empty string for no items", () => {
    expect(joinPt([])).toBe("");
  });

  it("returns a single item as is", () => {
    expect(joinPt(["A"])).toBe("A");
  });

  it("joins two items with 'e'", () => {
    expect(joinPt(["A", "B"])).toBe("A e B");
  });

  it("joins three or more with commas and a final 'e'", () => {
    expect(joinPt(["A", "B", "C"])).toBe("A, B e C");
    expect(joinPt(["A", "B", "C", "D"])).toBe("A, B, C e D");
  });
});
