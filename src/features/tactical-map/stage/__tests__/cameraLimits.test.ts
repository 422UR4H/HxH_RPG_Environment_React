import { Viewport } from "pixi-viewport";
import { Container, EventBoundary, FederatedPointerEvent, type PointData, type EventSystem } from "pixi.js";
import { describe, expect, it } from "vitest";
import { cameraLimits, bindCamera } from "../cameraLimits";
import type { GridShape } from "../../../../types/tacticalMap";

const grid: GridShape = {
  kind: "square", cols: 20, rows: 10, cellSize: 50, rotation: 0, skewRatio: 1,
  lineStyle: "solid", color: "grid", opacity: 1,
};
const bg = { url: "map", x: -100, y: 50, width: 800, height: 600, rotation: 0, opacity: 1 };

describe("camera limits", () => {
  it("covers the entire canvas and stops at the image edges even after a pan", () => {
    const limits = cameraLimits("player", grid, bg, 1200, 600)!;
    expect(limits.minScale).toBe(1.5);
    expect(limits.maxScale).toBe(4);
    expect(limits.pan(9000, 9000, 1.5)).toEqual({ x: 150, y: -75 });
    expect(limits.pan(-9000, -9000, 1.5)).toEqual({ x: 150, y: -375 });
    expect(limits.pan(-9000, -9000, 4)).toEqual({ x: -1600, y: -2000 });
  });

  it("adds half the image width and height on each side for the master", () => {
    const limits = cameraLimits("master", grid, bg, 1200, 600)!;
    expect(limits.minScale).toBe(0.75);
    expect(limits.maxScale).toBe(4);
    expect(limits.pan(9000, 9000, 1)).toEqual({ x: 500, y: 250 });
    expect(limits.pan(-9000, -9000, 1)).toEqual({ x: 100, y: -350 });
  });

  it("uses the world grid without an image and prioritizes coverage on tall screens", () => {
    const limits = cameraLimits("player", { ...grid, skewRatio: 0.5 }, null, 300, 1500)!;
    expect(limits.minScale).toBe(6);
    expect(limits.maxScale).toBeGreaterThanOrEqual(6);
    expect(limits.pan(99, 99, 6)).toEqual({ x: 0, y: -750 });
  });

  it("keeps every screen corner inside a rotated background", () => {
    const limits = cameraLimits("player", grid, { ...bg, rotation: 45 }, 800, 400)!;
    expect(limits.minScale).toBeCloseTo(Math.SQRT2);
    for (const scale of [limits.minScale, limits.maxScale]) {
      const { x, y } = limits.pan(5000, -5000, scale);
      for (const dx of [0, 800]) for (const dy of [0, 400]) {
        const u = (dx - x) / scale - 300;
        const v = (dy - y) / scale - 350;
        expect(Math.abs(u + v) / Math.SQRT2).toBeLessThanOrEqual(400.00001);
        expect(Math.abs(v - u) / Math.SQRT2).toBeLessThanOrEqual(300.00001);
      }
    }
  });
});

it("bounds real wheel and pinch events and reapplies limits after a manual zoom and resize", () => {
  const domElement: HTMLElement = document.createElement("canvas");
  const events = {
    domElement,
    mapPositionToPoint: (point: PointData, x: number, y: number) => { point.x = x; point.y = y; },
  } as EventSystem;
  const root = new Container();
  const vp = root.addChild(new Viewport({
    screenWidth: 1200, screenHeight: 600, noTicker: true, events,
  }).pinch().wheel());
  const limits = cameraLimits("player", grid, bg, 1200, 600);
  let reported = 0;
  const release = bindCamera(vp, limits, scale => { reported = scale; }, () => {});
  const wheel = (deltaY: number) =>
    domElement.dispatchEvent(new WheelEvent("wheel", { clientX: 100, clientY: 200, deltaY }));
  wheel(-5000);
  expect(reported).toBe(4);
  const atLimit = vp.x;
  wheel(-5000);
  expect(vp.x).toBeCloseTo(atLimit);
  wheel(5000);
  expect(reported).toBe(1.5);
  expect(vp.x).toBeCloseTo(150);

  const boundary = new EventBoundary(root);
  const touch = (pointerId: number, x: number) => {
    const event = new FederatedPointerEvent(boundary);
    event.pointerId = pointerId;
    event.pointerType = "touch";
    event.global.set(x, 300);
    return event;
  };
  vp.emit("pointerdown", touch(1, 10));
  vp.emit("pointerdown", touch(2, 900));
  vp.emit("pointermove", touch(1, 10));
  vp.emit("pointermove", touch(2, 900));
  vp.emit("pointermove", touch(2, 20));
  expect(vp.scale.x).toBe(1.5);
  expect(vp.x).toBeCloseTo(150);
  vp.emit("pointermove", touch(2, 800));
  expect(vp.scale.x).toBeGreaterThan(1.5);
  release();
  vp.resize(600, 2100);
  const cleanup = bindCamera(vp, cameraLimits("player", grid, bg, 600, 2100), () => {}, () => {});
  expect(vp.scale.x).toBe(3.5);
  expect(vp.y).toBeCloseTo(-175);
  cleanup();
  root.destroy({ children: true });
});

it("projects the screen into a rotated, compressed grid when there is no image", () => {
  const iso = { ...grid, rotation: 45, skewRatio: 0.5, originX: 30, originY: -10 };
  const limits = cameraLimits("player", iso, null, 800, 400)!;
  expect(limits.minScale).toBeCloseTo(800 * Math.SQRT2 / 500);
  const { x, y } = limits.pan(-10000, -10000, 3);
  for (const dx of [0, 800]) for (const dy of [0, 400]) {
    const u = (dx - x) / 3 - 530;
    const v = ((dy - y) / 3 - 240) / 0.5;
    expect(Math.abs(u + v) / Math.SQRT2).toBeLessThanOrEqual(500.00001);
    expect(Math.abs(v - u) / Math.SQRT2).toBeLessThanOrEqual(250.00001);
  }
});
