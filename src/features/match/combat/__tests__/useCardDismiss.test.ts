import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook } from "@testing-library/react";
import type { GridShape } from "../../../../types/tacticalMap";
import { consumeTap } from "../../../tactical-map/hooks/tapGesture";
import { createViewportStore } from "../viewportStore";
import { useCardDismiss } from "../useCardDismiss";

// 4 × 4 casas de 10 px: no mundo, de (0, 0) a (40, 40).
const grid: GridShape = {
  kind: "square", cols: 4, rows: 4, cellSize: 10, skewRatio: 1, rotation: 0,
  color: "#fff", opacity: 1, lineStyle: "solid",
};

let wrapper: HTMLDivElement;
let canvas: HTMLCanvasElement;

function fire(type: string, x: number, y: number, target: EventTarget = canvas, pointerId = 1, button = 0) {
  const e = Object.assign(new MouseEvent(type, { bubbles: true, clientX: x, clientY: y, button }), { pointerId });
  target.dispatchEvent(e);
}
function tap(x: number, y: number, target: EventTarget = canvas) {
  fire("pointerdown", x, y, target);
  fire("pointerup", x, y, target);
}

function setup(over: Partial<Parameters<typeof useCardDismiss>[0]> = {}) {
  const viewport = createViewportStore();
  // O canvas começa em (100, 50) na tela; o mundo, 20 px adiante, com zoom 2: a grade vai de
  // (120, 70) a (200, 150).
  viewport.set({ x: 20, y: 20, scale: 2 });
  const onDismiss = vi.fn();
  renderHook(() =>
    useCardDismiss({ ref: { current: wrapper }, enabled: true, grid, viewport, onDismiss, ...over }),
  );
  return onDismiss;
}

beforeEach(() => {
  wrapper = document.createElement("div");
  canvas = document.createElement("canvas");
  wrapper.append(canvas);
  document.body.append(wrapper);
  wrapper.getBoundingClientRect = () => ({ left: 100, top: 50 }) as DOMRect;
});
afterEach(() => wrapper.remove());

describe("useCardDismiss", () => {
  it("dismisses on a tap outside the grid", () => {
    const onDismiss = setup();
    tap(210, 100);
    expect(onDismiss).toHaveBeenCalledTimes(1);
    tap(110, 60);
    expect(onDismiss).toHaveBeenCalledTimes(2);
  });

  it("ignores a tap inside the grid", () => {
    const onDismiss = setup();
    tap(195, 145);
    tap(125, 75);
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it("ignores a drag", () => {
    const onDismiss = setup();
    fire("pointerdown", 210, 100);
    fire("pointermove", 230, 100);
    fire("pointerup", 210, 100);
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it("ignores a pinch and a cancelled gesture", () => {
    const onDismiss = setup();
    fire("pointerdown", 210, 100);
    fire("pointerdown", 260, 100, canvas, 2);
    fire("pointerup", 260, 100, canvas, 2);
    fire("pointerup", 210, 100);
    fire("pointerdown", 210, 100);
    fire("pointercancel", 210, 100);
    fire("pointerup", 210, 100);
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it("ignores the right button", () => {
    const onDismiss = setup();
    fire("pointerdown", 210, 100, canvas, 1, 2);
    fire("pointerup", 210, 100, canvas, 1, 2);
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it("ignores a tap that already has an owner", () => {
    const onDismiss = setup();
    canvas.addEventListener("pointerup", consumeTap);
    tap(210, 100);
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it("ignores taps that do not start on the map canvas", () => {
    const onDismiss = setup();
    tap(210, 100, wrapper);
    const other = document.createElement("canvas");
    document.body.append(other);
    tap(210, 100, other);
    other.remove();
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it("without a grid, any tap inside the stage dismisses", () => {
    const onDismiss = setup({ grid: undefined, viewport: createViewportStore() });
    const message = document.createElement("p");
    wrapper.append(message);
    tap(130, 80, message);
    expect(onDismiss).toHaveBeenCalledTimes(1);
    tap(130, 80, document.body);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it("does nothing while disabled or before the first viewport", () => {
    const onDismiss = vi.fn();
    setup({ enabled: false, onDismiss });
    setup({ viewport: createViewportStore(), onDismiss });
    tap(210, 100);
    expect(onDismiss).not.toHaveBeenCalled();
  });
});
