import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import DraggableCard from "../DraggableCard";
import { HOLD_MS } from "../../tactical-map/hooks/useHoldGesture";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

function setup(onDragStart = vi.fn()) {
  render(
    <DraggableCard draggable onDragStart={onDragStart}>
      <span>Bandido</span>
    </DraggableCard>,
  );
  return { onDragStart, target: screen.getByText("Bandido") };
}

const touchMove = (el: Element) => {
  const ev = new Event("touchmove", { bubbles: true, cancelable: true });
  el.dispatchEvent(ev);
  return ev;
};

describe("DraggableCard touch gesture", () => {
  it("does not prevent touchmove before the drag starts and prevents it after", () => {
    const { target } = setup();
    fireEvent.pointerDown(target, { pointerId: 1, pointerType: "touch", clientX: 0, clientY: 0 });
    expect(touchMove(target).defaultPrevented).toBe(false);
    act(() => {
      vi.advanceTimersByTime(HOLD_MS);
    });
    expect(touchMove(target).defaultPrevented).toBe(true);
    fireEvent.pointerUp(window, { pointerId: 1, pointerType: "touch" });
  });

  it("starts the drag at once on a sideways pull and keeps touchmove blocked", () => {
    const { onDragStart, target } = setup();
    fireEvent.pointerDown(target, { pointerId: 1, pointerType: "touch", clientX: 0, clientY: 0 });
    fireEvent.pointerMove(window, { pointerId: 1, pointerType: "touch", clientX: 12, clientY: 1 });
    expect(onDragStart).toHaveBeenCalledWith({ x: 12, y: 1 });
    expect(touchMove(target).defaultPrevented).toBe(true);
    fireEvent.pointerUp(window, { pointerId: 1, pointerType: "touch" });
  });

  it("releases the implicit pointer capture on a touch pointerdown", () => {
    const { target } = setup();
    const release = vi.fn();
    Object.assign(target, { hasPointerCapture: () => true, releasePointerCapture: release });
    fireEvent.pointerDown(target, { pointerId: 7, pointerType: "touch", clientX: 0, clientY: 0 });
    expect(release).toHaveBeenCalledWith(7);
    fireEvent.pointerUp(window, { pointerId: 7, pointerType: "touch" });
  });

  it("sets touch-action pan-y on the draggable wrapper", () => {
    const { target } = setup();
    expect(getComputedStyle(target.parentElement as Element).touchAction).toBe("pan-y");
  });
});
