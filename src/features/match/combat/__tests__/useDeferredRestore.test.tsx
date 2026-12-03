import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useDeferredRestore } from "../useDeferredRestore";

describe("useDeferredRestore", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("applies the value after the delay", () => {
    const apply = vi.fn();
    const { result } = renderHook(() => useDeferredRestore<string>(apply));
    act(() => result.current.schedule("historico", 340));
    act(() => void vi.advanceTimersByTime(339));
    expect(apply).not.toHaveBeenCalled();
    act(() => void vi.advanceTimersByTime(1));
    expect(apply).toHaveBeenCalledWith("historico");
  });

  it("applies at once with no delay", () => {
    const apply = vi.fn();
    const { result } = renderHook(() => useDeferredRestore<string>(apply));
    act(() => result.current.schedule("historico", 0));
    expect(apply).toHaveBeenCalledWith("historico");
  });

  it("cancel returns the value that was about to come back, and nothing comes back", () => {
    const apply = vi.fn();
    const { result } = renderHook(() => useDeferredRestore<string>(apply));
    act(() => result.current.schedule("historico", 340));
    expect(result.current.cancel()).toBe("historico");
    act(() => void vi.advanceTimersByTime(1000));
    expect(apply).not.toHaveBeenCalled();
  });

  it("cancel has nothing to return without a pending restore, or after it ran", () => {
    const apply = vi.fn();
    const { result } = renderHook(() => useDeferredRestore<string>(apply));
    expect(result.current.cancel()).toBeUndefined();
    act(() => result.current.schedule("historico", 340));
    act(() => void vi.advanceTimersByTime(340));
    expect(result.current.cancel()).toBeUndefined();
  });

  it("does not apply after unmounting", () => {
    const apply = vi.fn();
    const { result, unmount } = renderHook(() => useDeferredRestore<string>(apply));
    act(() => result.current.schedule("historico", 340));
    unmount();
    act(() => void vi.advanceTimersByTime(1000));
    expect(apply).not.toHaveBeenCalled();
  });
});
