import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { backSurfaceTop, useBackSurfaceTop } from "../useBackSurfaceTop";

describe("backSurfaceTop", () => {
  it("takes the highest visible surface", () => {
    expect(backSurfaceTop([
      { top: 420, height: 380, closing: false },
      { top: 360, height: 60, closing: false },
    ])).toBe(360);
  });

  it("ignores hidden (zero height) and closing surfaces", () => {
    expect(backSurfaceTop([
      { top: 0, height: 0, closing: false },
      { top: 120, height: 700, closing: true },
      { top: 420, height: 380, closing: false },
    ])).toBe(420);
  });

  it("is null with nothing behind", () => {
    expect(backSurfaceTop([])).toBeNull();
    expect(backSurfaceTop([{ top: 0, height: 0, closing: false }])).toBeNull();
  });
});

function surface(top: number, height: number, parent: HTMLElement = document.body) {
  const el = document.createElement("div");
  el.setAttribute("data-table-surface", "");
  el.getBoundingClientRect = () => ({ top, height, bottom: top + height, left: 0, right: 0, width: 0, x: 0, y: top, toJSON: () => ({}) });
  parent.appendChild(el);
  return el;
}

describe("useBackSurfaceTop", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("writes the top of the surface behind as a CSS variable", () => {
    surface(430, 370);
    const { result } = renderHook(() => useBackSurfaceTop(true));
    expect(result.current).toEqual({ "--status-back-top": "430px" });
  });

  it("skips a surface inside a closing zone", () => {
    const zone = document.createElement("div");
    zone.setAttribute("data-closing", "true");
    document.body.appendChild(zone);
    surface(100, 700, zone);
    surface(430, 370);
    const { result } = renderHook(() => useBackSurfaceTop(true));
    expect(result.current).toEqual({ "--status-back-top": "430px" });
  });

  it("re-measures when the screen changes size", () => {
    const el = surface(430, 370);
    const { result } = renderHook(() => useBackSurfaceTop(true));
    el.getBoundingClientRect = () => ({ top: 200, height: 190, bottom: 390, left: 0, right: 0, width: 0, x: 0, y: 200, toJSON: () => ({}) });
    act(() => {
      window.dispatchEvent(new Event("resize"));
    });
    expect(result.current).toEqual({ "--status-back-top": "200px" });
  });

  it("gives no style when off (window) or with nothing behind", () => {
    surface(430, 370);
    expect(renderHook(() => useBackSurfaceTop(false)).result.current).toBeUndefined();
    document.body.innerHTML = "";
    expect(renderHook(() => useBackSurfaceTop(true)).result.current).toBeUndefined();
  });
});
