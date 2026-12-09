import { CARD_FLING_CLOSE_SPEED } from "../../../../components/templates/cardSheet";

/** A lista em bottom sheet arrastada para baixo além desta fração da própria altura fecha ao soltar. */
export const DRAG_DISMISS_RATIO = 0.25;
/**
 * Soltou descendo a esta velocidade (px/ms) ou mais: fecha, mesmo sem chegar à fração (o mesmo arremesso que fecha o
 * cartão do painel, `CARD_FLING_CLOSE_SPEED`).
 */
export const DRAG_DISMISS_SPEED = CARD_FLING_CLOSE_SPEED;

/**
 * Se o arraste da alça/cabeçalho fecha a folha ao soltar. `offset` é o quanto ela desceu (px, nunca negativo),
 * `height` a altura dela e `velocity` a do dedo ao soltar (px/ms, positiva descendo).
 */
export function dragDismisses({ offset, height, velocity }: { offset: number; height: number; velocity: number }): boolean {
  if (offset <= 0) return false;
  return offset >= height * DRAG_DISMISS_RATIO || velocity >= DRAG_DISMISS_SPEED;
}
