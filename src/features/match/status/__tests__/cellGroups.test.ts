import { describe, expect, it } from "vitest";
import { cellGroups } from "../cellGroups";
import type { Piece } from "../../../../types/tacticalMap";

const piece = (id: string, characterId: string, col: number, row: number): Piece => ({
  id, characterId, coord: { slot: { kind: "square", col, row }, z: 0 }, visible: true,
});

describe("cellGroups", () => {
  it("groups two pieces on the same cell and keeps the lone piece apart", () => {
    const groups = cellGroups([piece("p1", "c1", 1, 1), piece("p2", "c2", 1, 1), piece("p3", "c3", 4, 4)]);
    expect(groups).toHaveLength(2);
    const pair = groups.find((g) => g.memberIds.length === 2)!;
    // Sem topPieceId a ordem é a de stackOffsets (por id): a última peça fica em cima.
    expect(pair).toEqual({ topId: "c2", memberIds: ["c2", "c1"] });
    expect(groups.find((g) => g.memberIds.length === 1)).toEqual({ topId: "c3", memberIds: ["c3"] });
  });

  it("puts the selected piece on top", () => {
    const groups = cellGroups([piece("p1", "c1", 1, 1), piece("p2", "c2", 1, 1)], "p1");
    expect(groups).toEqual([{ topId: "c1", memberIds: ["c1", "c2"] }]);
  });
});
