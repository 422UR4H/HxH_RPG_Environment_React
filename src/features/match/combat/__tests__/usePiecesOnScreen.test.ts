import { describe, it, expect } from "vitest";
import { act, renderHook } from "@testing-library/react";
import usePiecesOnScreen from "../usePiecesOnScreen";
import { createViewportStore } from "../viewportStore";
import type { GridShape, Piece } from "../../../../types/tacticalMap";

const grid: GridShape = {
  kind: "square", cols: 10, rows: 10, cellSize: 50, skewRatio: 1, rotation: 0,
  color: "grid", opacity: 1, lineStyle: "solid",
};
const piece: Piece = { id: "p1", characterId: "c1", coord: { slot: { kind: "square", col: 1, row: 1 }, z: 0 }, visible: true };

function run(characterIds: string[]) {
  const viewport = createViewportStore();
  let renders = 0;
  const pieces = new Map([["c1", piece]]);
  const { result } = renderHook(() => {
    renders++;
    return usePiecesOnScreen({ viewport, grid, pieces, characterIds, width: 400, height: 300 });
  });
  return { viewport, result, renders: () => renders };
}

describe("usePiecesOnScreen", () => {
  it("is false before the map has a viewport", () => {
    expect(run(["c1"]).result.current).toBe(false);
  });

  it("follows the pan, and only re-renders when the answer changes", () => {
    const { viewport, result, renders } = run(["c1"]);
    act(() => viewport.set({ x: 0, y: 0, scale: 1 }));
    expect(result.current).toBe(true);
    const before = renders();
    act(() => viewport.set({ x: 10, y: 0, scale: 1 }));
    expect(renders()).toBe(before);
    act(() => viewport.set({ x: -100, y: 0, scale: 1 }));
    expect(result.current).toBe(false);
  });

  it("is false when one of the characters has no visible piece", () => {
    const { viewport, result } = run(["c1", "c2"]);
    act(() => viewport.set({ x: 0, y: 0, scale: 1 }));
    expect(result.current).toBe(false);
  });
});
