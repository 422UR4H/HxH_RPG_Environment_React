import type { Piece } from "../../../types/tacticalMap";
import { isSameSlot } from "../../tactical-map/utils/coords";
import { stackOffsets } from "../../tactical-map/utils/stacking";

export type CellGroup = { topId: string; memberIds: string[] };

/**
 * As peças que dividem a mesma casa, em ids de personagem: a de cima primeiro, depois as outras de
 * cima para baixo. É a mesma regra que decide quem fica em cima no mapa (`stackOffsets`, com a
 * `topPieceId` por último), então a faixa fica na peça que se vê.
 */
export function cellGroups(pieces: Piece[], topPieceId?: string): CellGroup[] {
  const offsets = stackOffsets(pieces, topPieceId);
  const cells: Piece[][] = [];
  for (const p of pieces) {
    const cell = cells.find((c) => isSameSlot(c[0].coord.slot, p.coord.slot));
    if (cell) cell.push(p);
    else cells.push([p]);
  }
  return cells.map((members) => {
    const ordered = [...members].sort((a, b) => (offsets.get(b.id)?.index ?? 0) - (offsets.get(a.id)?.index ?? 0));
    return { topId: ordered[0].characterId, memberIds: ordered.map((p) => p.characterId) };
  });
}
