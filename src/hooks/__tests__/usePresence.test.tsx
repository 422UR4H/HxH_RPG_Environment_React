import { act, fireEvent, render, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MOTION_CLOSE_MS, MOTION_FALLBACK_MS, MOTION_OPEN_MS } from "../../styles/motion";
import { mockReducedMotion } from "../../test/reducedMotion";
import { usePresence } from "../usePresence";

function Probe({ open }: { open: boolean }) {
  const p = usePresence(open);
  return p.mounted ? (
    <div data-testid="el" data-phase={p.phase ?? "idle"} onAnimationEnd={p.onAnimationEnd}>
      <span data-testid="child" />
    </div>
  ) : null;
}

describe("usePresence", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("starts open without an entrance and settles an opening on animationend", () => {
    const { rerender, getByTestId } = render(<Probe open />);
    expect(getByTestId("el").dataset.phase).toBe("idle");
    rerender(<Probe open={false} />);
    fireEvent.animationEnd(getByTestId("el"));
    rerender(<Probe open />);
    expect(getByTestId("el").dataset.phase).toBe("enter");
    fireEvent.animationEnd(getByTestId("el"));
    expect(getByTestId("el").dataset.phase).toBe("idle");
  });

  it("stays mounted while exiting until animationend, ignoring bubbled child events", () => {
    const { rerender, getByTestId, queryByTestId } = render(<Probe open />);
    rerender(<Probe open={false} />);
    expect(getByTestId("el").dataset.phase).toBe("exit");
    fireEvent.animationEnd(getByTestId("child"));
    expect(queryByTestId("el")).not.toBeNull();
    fireEvent.animationEnd(getByTestId("el"));
    expect(queryByTestId("el")).toBeNull();
  });

  it("reopening mid-exit cancels the exit", () => {
    const { rerender, getByTestId } = render(<Probe open />);
    rerender(<Probe open={false} />);
    rerender(<Probe open />);
    expect(getByTestId("el").dataset.phase).toBe("enter");
  });

  it("unmounts by timer when animationend never arrives", () => {
    const { rerender, queryByTestId } = render(<Probe open />);
    rerender(<Probe open={false} />);
    act(() => void vi.advanceTimersByTime(MOTION_CLOSE_MS + MOTION_FALLBACK_MS - 1));
    expect(queryByTestId("el")).not.toBeNull();
    act(() => void vi.advanceTimersByTime(1));
    expect(queryByTestId("el")).toBeNull();
  });

  it("settles an entrance by timer too", () => {
    const { rerender, getByTestId } = render(<Probe open={false} />);
    rerender(<Probe open />);
    expect(getByTestId("el").dataset.phase).toBe("enter");
    act(() => void vi.advanceTimersByTime(MOTION_OPEN_MS + MOTION_FALLBACK_MS));
    expect(getByTestId("el").dataset.phase).toBe("idle");
  });

  it("with reduced motion there is no phase and closing unmounts at once", () => {
    const restore = mockReducedMotion(true);
    const { rerender, queryByTestId, getByTestId } = render(<Probe open={false} />);
    rerender(<Probe open />);
    expect(getByTestId("el").dataset.phase).toBe("idle");
    rerender(<Probe open={false} />);
    expect(queryByTestId("el")).toBeNull();
    restore();
  });

  it("instant skips the exit", () => {
    const { result, rerender } = renderHook(({ open }) => usePresence(open, { instant: true }), {
      initialProps: { open: true },
    });
    rerender({ open: false });
    expect(result.current.mounted).toBe(false);
  });
});
