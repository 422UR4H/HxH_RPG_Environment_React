import { useSyncExternalStore } from "react";
import type { GridShape, Piece } from "../../../types/tacticalMap";
import { pieceScreenAnchor } from "../../tactical-map/utils/screenAnchor";
import { anchorInView } from "./overlayLayout";
import type { ViewportStore } from "./viewportStore";

/**
 * A peça de cada uma destas fichas está à vista no mapa (logo, os botões de reação dela também)?
 * Assina o enquadramento, mas o retrato é um booleano: pan e zoom só re-renderizam a página
 * quando a resposta muda.
 */
export default function usePiecesOnScreen({
  viewport,
  grid,
  pieces,
  characterIds,
  width,
  height,
}: {
  viewport: ViewportStore;
  grid: GridShape | undefined;
  pieces: ReadonlyMap<string, Piece>;
  characterIds: string[];
  width: number;
  height: number;
}): boolean {
  return useSyncExternalStore(viewport.subscribe, () => {
    const t = viewport.getSnapshot();
    if (!t || !grid) return false;
    return characterIds.every((id) => {
      const piece = pieces.get(id);
      return !!piece && anchorInView(pieceScreenAnchor(piece.coord.slot, grid, t), width, height);
    });
  });
}
