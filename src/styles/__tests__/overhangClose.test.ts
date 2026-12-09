import { describe, expect, it } from "vitest";
import { closeAnchor } from "../overhangClose";

// `css` devolve uma lista de pedaços; juntar dá o texto da regra.
const rule = (...args: Parameters<typeof closeAnchor>) => closeAnchor(...args).join("").replace(/\s+/g, " ").trim();

describe("closeAnchor", () => {
  it("overhangs 10 px up and 10 px right by default", () => {
    expect(rule()).toBe("position: absolute; top: -10px; right: -10px;");
  });

  it("writes zero as 0px, never -0px", () => {
    expect(rule({ out: 0 })).toContain("right: 0px;");
    expect(rule({ out: 0 })).not.toContain("-0px");
  });

  it("recedes inward when out is negative", () => {
    expect(rule({ out: -20 })).toContain("right: 20px;");
  });

  it("accepts a custom rise", () => {
    expect(rule({ up: 25, out: 0 })).toContain("top: -25px;");
  });
});
