// Onde o balão do motivo do cadeado fica na tela (puro, medido do item "Ação").

const MAX_WIDTH = 440;
/** Folga até a borda da tela, como a pilha de avisos (R7). */
const SCREEN_MARGIN = 20;
/** Do item ao balão: a seta (8 px) mais um respiro. */
const GAP = 14;
/** O X do balão vaza 10 px para cima: o topo do balão não sobe acima do topo do item mais isso. */
const CLOSE_LEAK = 10;
/** A seta fica longe dos cantos arredondados do balão. */
const ARROW_EDGE = 16;

export type BalloonPlacement = "above" | "beside";

export type BalloonBox = {
  left: number;
  width: number;
  /** `above`: distância do rodapé da tela até o balão. */
  bottom?: number;
  /** `beside`: o centro vertical do balão (a CSS o sobe pela metade da altura). */
  top?: number;
  /** `above`: a seta na horizontal; `beside` empurrado: a seta na vertical (do topo do balão), dentro dele. */
  arrow?: number;
};

/**
 * Onde o balão fica, em px da tela, a partir do retângulo do item "Ação": acima dele (rodapé empilhado),
 * com a seta sob o centro do item; ou ao lado (coluna), centrado na altura do item. Ao lado, se o balão
 * (de altura `height`, 0 se ainda não medida) subiria além do topo do item (+ o vazamento do X), ele desce
 * até ali e a seta, que deixa de ficar no meio, continua apontando para o centro do item.
 */
export function placeBalloon(
  item: DOMRect,
  placement: BalloonPlacement,
  viewW: number,
  viewH: number,
  height = 0,
): BalloonBox {
  if (placement === "above") {
    const width = Math.min(viewW - 2 * SCREEN_MARGIN, MAX_WIDTH);
    const center = item.left + item.width / 2;
    const left = Math.max(SCREEN_MARGIN, Math.min(center - width / 2, viewW - width - SCREEN_MARGIN));
    // A seta fica sob o item, mas dentro do balão (longe dos cantos arredondados).
    const arrow = Math.max(16, Math.min(center - left, width - 16));
    return { left, width, bottom: viewH - item.top + GAP, arrow };
  }
  const left = item.right + GAP;
  const width = Math.max(0, Math.min(MAX_WIDTH, viewW - left - SCREEN_MARGIN));
  const center = item.top + item.height / 2;
  const minTop = item.top + CLOSE_LEAK;
  if (height <= 0 || center - height / 2 >= minTop) return { left, width, top: center };
  const arrow = Math.max(ARROW_EDGE, Math.min(center - minTop, height - ARROW_EDGE));
  return { left, width, top: minTop + height / 2, arrow };
}

