import { describe, expect, it } from "vitest";
import { DRAG_DISMISS_SPEED, dragDismisses } from "../dragDismiss";

describe("dragDismisses", () => {
  it("closes past a quarter of the height", () => {
    expect(dragDismisses({ offset: 100, height: 400, velocity: 0 })).toBe(true);
    expect(dragDismisses({ offset: 99, height: 400, velocity: 0 })).toBe(false);
  });

  it("closes on a fast downward flick even when short", () => {
    expect(dragDismisses({ offset: 20, height: 400, velocity: DRAG_DISMISS_SPEED })).toBe(true);
    expect(dragDismisses({ offset: 20, height: 400, velocity: DRAG_DISMISS_SPEED - 0.01 })).toBe(false);
  });

  it("never closes without moving down", () => {
    expect(dragDismisses({ offset: 0, height: 400, velocity: 2 })).toBe(false);
  });
});
