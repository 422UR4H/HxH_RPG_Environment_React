import { describe, it, expect, vi, afterEach } from "vitest";
import { renderHook } from "@testing-library/react";
import { SEND_GUARD_MS, useSendGuard } from "../useSendGuard";

afterEach(() => vi.restoreAllMocks());

describe("useSendGuard", () => {
  it("holds the send for a moment every time the card opens", () => {
    const now = vi.spyOn(performance, "now").mockReturnValue(1000);
    const { result, rerender } = renderHook(({ open }) => useSendGuard(open), { initialProps: { open: false } });
    rerender({ open: true });
    expect(result.current.sendHeld()).toBe(true);
    now.mockReturnValue(1000 + SEND_GUARD_MS - 1);
    expect(result.current.sendHeld()).toBe(true);
    now.mockReturnValue(1000 + SEND_GUARD_MS);
    expect(result.current.sendHeld()).toBe(false);

    rerender({ open: false });
    now.mockReturnValue(5000);
    rerender({ open: true });
    expect(result.current.sendHeld()).toBe(true);
  });

  it("holds the reopening for a moment after a panel control closed the card, and only then", () => {
    const now = vi.spyOn(performance, "now").mockReturnValue(1000);
    const { result } = renderHook(() => useSendGuard(false));
    expect(result.current.reopenHeld()).toBe(false);
    result.current.markClosed();
    now.mockReturnValue(1000 + SEND_GUARD_MS - 1);
    expect(result.current.reopenHeld()).toBe(true);
    now.mockReturnValue(1000 + SEND_GUARD_MS);
    expect(result.current.reopenHeld()).toBe(false);
  });
});
