import { describe, expect, it } from "vitest";
import { NEN_PRINCIPLES_GEOMETRY } from "../geometry";
import { shapeBounds } from "../shapeBounds";

describe("shapeBounds", () => {
  it("bounds an ellipse by its radii", () => {
    expect(shapeBounds({ kind: "ellipse", cx: 10, cy: 20, rx: 5, ry: 3 })).toEqual({ x0: 5, y0: 17, x1: 15, y1: 23 });
  });

  it("follows relative and absolute path commands", () => {
    expect(shapeBounds({ kind: "path", d: "M10,10l5,0L20,30h-15v-25Z" })).toEqual({ x0: 5, y0: 5, x1: 20, y1: 30 });
  });

  it("keeps curves inside the hull of their control points", () => {
    const b = shapeBounds({ kind: "path", d: "M0,0c0,-10,10,-10,10,0s10,10,10,0q5,8,10,0" });
    expect(b).toEqual({ x0: 0, y0: -10, x1: 30, y1: 10 });
  });

  it("widens a short arc by its sagitta and a large arc by its radius", () => {
    const short = shapeBounds({ kind: "path", d: "M0,0a100,100,0,0,0,20,0" });
    expect(short.y0).toBeLessThanOrEqual(-0.5); // flecha de um arco de 20 num raio de 100 ≈ 0,5
    expect(short.y1).toBeGreaterThanOrEqual(0.5);
    const large = shapeBounds({ kind: "path", d: "M0,0a100,100,0,1,0,20,0" });
    expect(large.y0).toBeLessThanOrEqual(-100);
  });

  it("parses the Nen arrows and arcs inside the diagram", () => {
    NEN_PRINCIPLES_GEOMETRY.shapes.forEach((s) => {
      const b = shapeBounds(s);
      expect(b.x0).toBeGreaterThanOrEqual(0);
      expect(b.y0).toBeGreaterThanOrEqual(0);
      expect(b.x1).toBeLessThanOrEqual(1280);
      expect(b.y1).toBeLessThanOrEqual(1024);
      expect(b.x1).toBeGreaterThan(b.x0);
    });
  });
});
