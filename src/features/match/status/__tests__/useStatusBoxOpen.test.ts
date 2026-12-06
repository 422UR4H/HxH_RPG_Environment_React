import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { useStatusBoxOpen } from "../useStatusBoxOpen";

afterEach(() => { document.body.innerHTML = ""; });

const down = (target: Element | Window) => act(() => {
  target.dispatchEvent(new Event("pointerdown", { bubbles: true }));
});

describe("useStatusBoxOpen", () => {
  it("toggle opens and closes the box of a key", () => {
    const { result } = renderHook(() => useStatusBoxOpen());
    act(() => result.current.toggle("a"));
    expect(result.current.openKey).toBe("a");
    act(() => result.current.toggle("a"));
    expect(result.current.openKey).toBeNull();
  });

  it("toggling another key swaps the open box", () => {
    const { result } = renderHook(() => useStatusBoxOpen());
    act(() => result.current.toggle("a"));
    act(() => result.current.toggle("b"));
    expect(result.current.openKey).toBe("b");
  });

  it("closes on a pointerdown outside and keeps open inside its own anchor", () => {
    document.body.innerHTML = `<div data-status-anchor="a"><span id="in"></span></div><div id="out"></div>`;
    const { result } = renderHook(() => useStatusBoxOpen());
    act(() => result.current.toggle("a"));
    down(document.getElementById("in")!);
    expect(result.current.openKey).toBe("a");
    down(document.getElementById("out")!);
    expect(result.current.openKey).toBeNull();
  });

  it("closes on a pointerdown inside another anchor", () => {
    document.body.innerHTML = `<div data-status-anchor="b"><span id="in"></span></div>`;
    const { result } = renderHook(() => useStatusBoxOpen());
    act(() => result.current.toggle("a"));
    down(document.getElementById("in")!);
    expect(result.current.openKey).toBeNull();
  });

  it("closes on Escape", () => {
    const { result } = renderHook(() => useStatusBoxOpen());
    act(() => result.current.toggle("a"));
    act(() => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })); });
    expect(result.current.openKey).toBeNull();
  });

  it("closes on a wheel (desktop zoom does not fire pointerdown)", () => {
    const { result } = renderHook(() => useStatusBoxOpen());
    act(() => result.current.toggle("a"));
    act(() => { window.dispatchEvent(new WheelEvent("wheel", { deltaY: 40 })); });
    expect(result.current.openKey).toBeNull();
  });
});
