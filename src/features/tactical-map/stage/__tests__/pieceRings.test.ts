import { describe, expect, it } from "vitest";
import { pieceRings } from "../pieceRings";

describe("pieceRings", () => {
  it("touches the visible edge of the gungi and limits a single stroke to 3.5 screen pixels", () => {
    const [ring] = pieceRings(50, 2, { selected: true });
    expect(ring.width).toBeCloseTo(1.75);
    expect(ring.radius - ring.width / 2).toBeCloseTo(43.2);
  });

  it.each([0.08, 0.36, 0.6, 1, 3])("keeps the target between selection and open turn at zoom %f", (zoom) => {
    const rings = pieceRings(50, zoom, { selected: true, target: true, activeTurn: true });
    expect(rings.map((ring) => ring.kind)).toEqual(["selected", "target", "activeTurn"]);
    let edge = 31.5;
    for (const ring of rings) {
      expect(ring.radius - ring.width / 2).toBeGreaterThanOrEqual(edge);
      edge = ring.radius + ring.width / 2;
    }
    expect(edge).toBeLessThan(50);
  });

  it("distinguishes inspection from selection", () => {
    expect(pieceRings(50, 1, { inspected: true }).map(r => r.kind)).toEqual(["inspected"]);
    expect(pieceRings(50, 1, {})).toEqual([]);
  });
});
