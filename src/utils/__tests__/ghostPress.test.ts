import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GHOST_PRESS_MS, swallowGhostPress } from "../ghostPress";

const seen = vi.fn();
const press = (type: string, detail = 1) => {
  const e = new MouseEvent(type, { bubbles: true, cancelable: true, detail });
  document.body.dispatchEvent(e);
  return e;
};

beforeEach(() => {
  vi.useFakeTimers();
  seen.mockReset();
  document.body.addEventListener("mousedown", seen);
  document.body.addEventListener("click", seen);
});
afterEach(() => {
  vi.advanceTimersByTime(GHOST_PRESS_MS);
  vi.useRealTimers();
  document.body.removeEventListener("mousedown", seen);
  document.body.removeEventListener("click", seen);
});

describe("swallowGhostPress", () => {
  it("swallows the mousedown and the click of the touch, once", () => {
    swallowGhostPress();
    expect(press("mousedown").defaultPrevented).toBe(true);
    expect(press("click").defaultPrevented).toBe(true);
    expect(seen).not.toHaveBeenCalled();
    press("click");
    expect(seen).toHaveBeenCalledTimes(1);
  });

  it("gives up at the next pointerdown: that press is real", () => {
    swallowGhostPress();
    document.body.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    press("mousedown");
    press("click");
    expect(seen).toHaveBeenCalledTimes(2);
  });

  it("gives up when no ghost comes in time", () => {
    swallowGhostPress();
    vi.advanceTimersByTime(GHOST_PRESS_MS);
    press("click");
    expect(seen).toHaveBeenCalledTimes(1);
  });

  it("lets the keyboard and the screen reader through", () => {
    swallowGhostPress();
    expect(press("click", 0).defaultPrevented).toBe(false);
    expect(seen).toHaveBeenCalledTimes(1);
  });
});
