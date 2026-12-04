import { describe, it, expect } from "vitest";
import { renderHook } from "@testing-library/react";
import { useLatestCallback } from "../useLatestCallback";

describe("useLatestCallback", () => {
  it("keeps the same identity across renders", () => {
    const { result, rerender } = renderHook(({ n }) => useLatestCallback(() => n), { initialProps: { n: 1 } });
    const first = result.current;
    rerender({ n: 2 });
    rerender({ n: 3 });
    expect(result.current).toBe(first);
  });

  it("always calls the newest closure (never stale state)", () => {
    const { result, rerender } = renderHook(({ n }) => useLatestCallback((add: number) => n + add), {
      initialProps: { n: 1 },
    });
    const stable = result.current;
    expect(stable(10)).toBe(11);
    rerender({ n: 5 });
    expect(stable(10)).toBe(15);
  });
});
