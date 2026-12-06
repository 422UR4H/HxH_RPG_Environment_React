import { describe, it, expect } from "vitest";
import { renderHook } from "@testing-library/react";
import { useStableSet } from "../useStableSet";

describe("useStableSet", () => {
  it("keeps the previous Set while the contents are equal", () => {
    const { result, rerender } = renderHook(({ s }) => useStableSet(s), { initialProps: { s: new Set(["a", "b"]) } });
    const first = result.current;
    rerender({ s: new Set(["b", "a"]) });
    expect(result.current).toBe(first);
  });

  it("switches to the new Set when a member changes or the size differs", () => {
    const { result, rerender } = renderHook(({ s }) => useStableSet(s), { initialProps: { s: new Set(["a"]) } });
    const next = new Set(["b"]);
    rerender({ s: next });
    expect(result.current).toBe(next);
    const bigger = new Set(["b", "c"]);
    rerender({ s: bigger });
    expect(result.current).toBe(bigger);
  });
});
