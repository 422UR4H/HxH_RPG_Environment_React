import { describe, it, expect } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useFocusedTarget } from "../panelFocus";

describe("useFocusedTarget", () => {
  it("focuses the first target and has none without targets", () => {
    expect(renderHook(() => useFocusedTarget([])).result.current[0]).toBeUndefined();
    expect(renderHook(() => useFocusedTarget(["a", "b"])).result.current[0]).toBe("a");
  });

  it("focuses a target that was just added", () => {
    const { result, rerender } = renderHook(({ t }) => useFocusedTarget(t), { initialProps: { t: ["a"] } });
    rerender({ t: ["a", "b"] });
    expect(result.current[0]).toBe("b");
  });

  it("keeps the chosen target while it stays a target", () => {
    const { result, rerender } = renderHook(({ t }) => useFocusedTarget(t), { initialProps: { t: ["a", "b"] } });
    act(() => result.current[1]("b"));
    rerender({ t: ["a", "b"] });
    expect(result.current[0]).toBe("b");
  });

  it("falls back to the first target when the focused one leaves", () => {
    const { result, rerender } = renderHook(({ t }) => useFocusedTarget(t), { initialProps: { t: ["a", "b"] } });
    act(() => result.current[1]("b"));
    rerender({ t: ["a"] });
    expect(result.current[0]).toBe("a");
  });

  it("settles with a fresh array on every render", () => {
    const { result, rerender } = renderHook(() => useFocusedTarget(["a", "b"]));
    act(() => result.current[1]("b"));
    rerender();
    expect(result.current[0]).toBe("b");
  });
});
