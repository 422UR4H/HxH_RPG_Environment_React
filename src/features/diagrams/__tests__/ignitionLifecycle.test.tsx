import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { makeGlowImages } from "../glowBitmaps";
import GlowDiagram from "../GlowDiagram";
import { NEN_PRINCIPLES_GEOMETRY, PHYSICAL_GEOMETRY } from "../geometry";

const { draw, create } = vi.hoisted(() => {
  const draw = vi.fn((ms: number) => ms >= 830);
  return { draw, create: vi.fn(() => ({ duration: 850, draw })) };
});
vi.mock("../glowBitmaps", () => ({ makeGlowImages: vi.fn(async () => undefined) }));
vi.mock("../ignition", () => ({ createIgnition: create }));

const frames = new Map<number, FrameRequestCallback>();
let next = 0;
let report: (visible: boolean, width?: number) => void;
let measure: (width: number) => void;
let reduce: () => void;
const fade = { cancel: vi.fn(), pause: vi.fn(), play: vi.fn(), onfinish: undefined as undefined | (() => void) };
const animate = vi.fn(() => fade);
const frame = (now: number) => act(() => {
  const queued = [...frames.values()];
  frames.clear();
  queued.forEach((cb) => cb(now));
});
const diagram = <GlowDiagram geometry={PHYSICAL_GEOMETRY} color="physical" />;

beforeEach(() => {
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => { frames.set(++next, cb); return next; });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => frames.delete(id));
  vi.stubGlobal("IntersectionObserver", class {
    constructor(cb: IntersectionObserverCallback) {
      report = (isIntersecting, width = 300) => act(() => cb([{
        isIntersecting, boundingClientRect: { width, height: width },
      } as IntersectionObserverEntry], this as never));
    }
    observe() {}
    disconnect() {}
  });
  vi.stubGlobal("ResizeObserver", class {
    constructor(cb: ResizeObserverCallback) {
      measure = (width) => act(() => cb([{ contentRect: { width, height: width } } as ResizeObserverEntry], this as never));
    }
    observe() {}
    disconnect() {}
  });
  const media = new EventTarget() as MediaQueryList;
  vi.stubGlobal("matchMedia", () => media);
  reduce = () => act(() => {
    Object.defineProperty(media, "matches", { value: true });
    media.dispatchEvent(new Event("change"));
  });
  Object.defineProperty(HTMLCanvasElement.prototype, "animate", { configurable: true, value: animate });
});

afterEach(() => {
  Reflect.deleteProperty(HTMLCanvasElement.prototype, "animate");
  frames.clear();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it("pauses outside the viewport, closes in the contact frame and releases the overlay", () => {
  const { container } = render(diagram);
  measure(300);
  report(true);
  frame(100);
  frame(300);
  expect(draw).toHaveBeenLastCalledWith(200);
  report(false);
  frame(1800);
  expect(draw).toHaveBeenLastCalledWith(200);
  report(true);
  frame(2000);
  frame(2630);
  expect(animate).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ duration: 1470 }));
  expect(container.querySelector("canvas")).not.toBeNull();
  report(false);
  expect(fade.pause).toHaveBeenCalled();
  report(true);
  expect(fade.play).toHaveBeenCalled();
  fade.onfinish?.();
  expect(container.querySelector("canvas")).toBeNull();
});

it("keeps the painted frame until the next draw when resized", () => {
  const { container } = render(diagram);
  measure(320);
  report(true);
  frame(100);
  const canvas = container.querySelector("canvas")!;
  measure(480);
  expect([canvas.width, canvas.height]).toEqual([320, 320]);
  frame(120);
  expect([canvas.width, canvas.height]).toEqual([480, 480]);
  expect(draw).toHaveBeenLastCalledWith(20);
});

it("starts again after display none and stops immediately on reduced motion", () => {
  const { container } = render(diagram);
  measure(300);
  report(true);
  frame(100);
  frame(600);
  measure(0);
  report(false, 0);
  expect(container.querySelector("canvas")).toBeNull();
  measure(300);
  report(true);
  frame(3200);
  expect(draw).toHaveBeenLastCalledWith(0);
  reduce();
  expect(container.querySelector("canvas")).toBeNull();
  expect(container.firstElementChild).toHaveAttribute("data-motion", "off");
});

it("leaves partial paint to the SVG and cancels the full colour drawing", () => {
  const { container, rerender } = render(diagram);
  measure(300);
  report(true);
  frame(1);
  expect(container.querySelector("canvas")).not.toBeNull();
  rerender(<GlowDiagram geometry={PHYSICAL_GEOMETRY} color="physical" paint={{ nodes: ["RES"], segments: [] }} />);
  expect(container.querySelector("canvas")).toBeNull();
  expect(container.firstElementChild).not.toHaveAttribute("data-igniting");
});

it.each([
  ["physical", PHYSICAL_GEOMETRY, "normal"],
  ["nen", NEN_PRINCIPLES_GEOMETRY, "screen"],
] as const)("uses the %s closing blend only at contact", (color, geometry, blend) => {
  const { container } = render(<GlowDiagram geometry={geometry} color={color} />);
  measure(300);
  report(true);
  frame(0);
  const canvas = container.querySelector("canvas")!;
  expect(getComputedStyle(canvas).mixBlendMode).not.toBe("screen");
  frame(830);
  expect(canvas.style.mixBlendMode).toBe(blend);
});

it("waits for the visible Nen trace before preparing the layers, even below the fold", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  const { container } = render(<GlowDiagram geometry={NEN_PRINCIPLES_GEOMETRY} color="nen" />);
  measure(300);
  report(false);
  await act(async () => { await vi.advanceTimersByTimeAsync(2000); });
  expect(container.querySelector(".part")).toBeNull();
  report(true);
  frame(100);
  frame(800);
  await act(async () => {});
  expect(makeGlowImages).not.toHaveBeenCalled();
  frame(940);
  frame(960);
  await act(async () => {});
  expect(makeGlowImages).toHaveBeenCalledTimes(1);
  expect(animate).toHaveBeenCalledTimes(1);
});
