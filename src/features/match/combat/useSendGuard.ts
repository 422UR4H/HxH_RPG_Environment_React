import { useCallback, useEffect, useRef } from "react";

/** Quanto dura a trava depois de o cartão abrir e depois de um controle dele o fechar. */
export const SEND_GUARD_MS = 400;

/**
 * O botão redondo de enviar e o item "Ação" ocupam o mesmo lugar: o 2º toque de um toque duplo
 * cairia no outro. `sendHeld`: o cartão acabou de abrir, o envio é ignorado. `reopenHeld`: um
 * controle do painel (o envio, Mover) ou o arraste acabou de fechá-lo (`markClosed`) e o 2º toque, agora no item
 * "Ação" ou no mapa, não o reabre.
 */
export function useSendGuard(cardOpen: boolean) {
  const openedAt = useRef(-Infinity);
  const closedAt = useRef(-Infinity);
  useEffect(() => {
    if (cardOpen) openedAt.current = performance.now();
  }, [cardOpen]);
  const sendHeld = useCallback(() => performance.now() - openedAt.current < SEND_GUARD_MS, []);
  const markClosed = useCallback(() => {
    closedAt.current = performance.now();
  }, []);
  const reopenHeld = useCallback(() => performance.now() - closedAt.current < SEND_GUARD_MS, []);
  return { sendHeld, markClosed, reopenHeld };
}
