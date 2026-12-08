// Onde o balão do motivo do cadeado fica na tela (puro, medido do item "Ação").

const MAX_WIDTH = 440;
/** Folga até a borda da tela, como a pilha de avisos (R7). */
const SCREEN_MARGIN = 20;
/** Do item ao balão: a seta (8 px) mais um respiro. */
const GAP = 14;

export type BalloonPlacement = "above" | "beside";

export type BalloonBox = {
  left: number;
  width: number;
  /** `above`: distância do rodapé da tela até o balão. */
  bottom?: number;
  /** `beside`: o centro vertical do balão (a CSS o sobe pela metade da altura). */
  top?: number;
  /** `above`: a seta na horizontal, dentro do balão. */
  arrow?: number;
};

/**
 * Onde o balão fica, em px da tela, a partir do retângulo do item "Ação": acima dele (rodapé empilhado),
 * com a seta sob o centro do item; ou ao lado (coluna), centrado na altura do item.
 */
export function placeBalloon(item: DOMRect, placement: BalloonPlacement, viewW: number, viewH: number): BalloonBox {
  if (placement === "above") {
    const width = Math.min(viewW - 2 * SCREEN_MARGIN, MAX_WIDTH);
    const center = item.left + item.width / 2;
    const left = Math.max(SCREEN_MARGIN, Math.min(center - width / 2, viewW - width - SCREEN_MARGIN));
    // A seta fica sob o item, mas dentro do balão (longe dos cantos arredondados).
    const arrow = Math.max(16, Math.min(center - left, width - 16));
    return { left, width, bottom: viewH - item.top + GAP, arrow };
  }
  const left = item.right + GAP;
  return {
    left,
    width: Math.max(0, Math.min(MAX_WIDTH, viewW - left - SCREEN_MARGIN)),
    top: item.top + item.height / 2,
  };
}

