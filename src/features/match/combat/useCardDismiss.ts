import { useEffect } from "react";
import type { RefObject } from "react";
import type { GridShape } from "../../../types/tacticalMap";
import { createTapTracker, isTapConsumed } from "../../tactical-map/hooks/tapGesture";
import { isSlotInBounds, worldToSlot } from "../../tactical-map/utils/coords";
import type { ViewportStore } from "./viewportStore";

/**
 * Toque no mapa fora da grade recolhe o cartão do jogador. Dentro da grade o toque já tem dono: a
 * casa vazia chega por `onEmptySlotClick`; peça e parede escolhem alvo. Ouve na `window`, que vem
 * depois do canvas, onde a parede marca o toque como dela. Sem grade (nenhum mapa, ou esperando o
 * tabuleiro) não há canvas: qualquer toque no palco recolhe.
 */
export function useCardDismiss({
  ref,
  enabled,
  grid,
  viewport,
  onDismiss,
}: {
  /** O invólucro do mapa (o canvas, ou a mensagem no lugar dele). */
  ref: RefObject<HTMLElement | null>;
  enabled: boolean;
  grid: GridShape | undefined;
  viewport: ViewportStore;
  onDismiss: () => void;
}): void {
  useEffect(() => {
    if (!enabled) return;
    const tracker = createTapTracker();
    const onDown = (e: PointerEvent) => {
      const inside = e.target instanceof Node && !!ref.current?.contains(e.target);
      if (inside && (!grid || e.target instanceof HTMLCanvasElement)) tracker.down(e);
      else tracker.cancel();
    };
    const onMove = (e: PointerEvent) => tracker.move(e);
    const onUp = (e: PointerEvent) => {
      if (!tracker.up(e) || isTapConsumed(e)) return;
      if (!grid) {
        onDismiss();
        return;
      }
      const t = viewport.getSnapshot();
      const rect = ref.current?.getBoundingClientRect();
      if (!t || !rect) return;
      const world = { x: (e.clientX - rect.left - t.x) / t.scale, y: (e.clientY - rect.top - t.y) / t.scale };
      if (!isSlotInBounds(worldToSlot(world, grid), grid)) onDismiss();
    };
    const onCancel = () => tracker.cancel();
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
    };
  }, [ref, enabled, grid, viewport, onDismiss]);
}
