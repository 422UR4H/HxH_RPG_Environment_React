import { describe, it, expect, vi, afterEach } from "vitest";
import { renderHook } from "@testing-library/react";
import { freezeClock } from "../../../../test/frozenClock";
import { SEND_GUARD_MS, useSendGuard } from "../useSendGuard";

afterEach(() => vi.restoreAllMocks());

describe("useSendGuard", () => {
  it("holds the send for a moment every time the card opens", () => {
    const clock = freezeClock();
    const { result, rerender } = renderHook(({ open }) => useSendGuard(open), { initialProps: { open: false } });
    rerender({ open: true });
    expect(result.current.sendHeld()).toBe(true);
    clock.advance(SEND_GUARD_MS - 1);
    expect(result.current.sendHeld()).toBe(true);
    clock.advance(1);
    expect(result.current.sendHeld()).toBe(false);

    rerender({ open: false });
    clock.advance(5000);
    rerender({ open: true });
    expect(result.current.sendHeld()).toBe(true);
  });

  it("holds the reopening for a moment after a panel control closed the card, and only then", () => {
    const clock = freezeClock();
    const { result } = renderHook(() => useSendGuard(false));
    expect(result.current.reopenHeld()).toBe(false);
    result.current.markClosed();
    clock.advance(SEND_GUARD_MS - 1);
    expect(result.current.reopenHeld()).toBe(true);
    clock.advance(1);
    expect(result.current.reopenHeld()).toBe(false);
  });
});
