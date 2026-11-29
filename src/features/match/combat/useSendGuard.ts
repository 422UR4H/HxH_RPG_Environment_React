import { useCallback, useEffect, useRef } from "react";

/** Quanto o envio espera depois de o cartão abrir. */
export const SEND_GUARD_MS = 400;

/**
 * O botão redondo de enviar nasce no lugar do item "Ação": o 2º toque de um toque duplo em "Ação"
 * cairia nele. A função devolvida diz se o envio ainda deve ser ignorado.
 */
export function useSendGuard(cardOpen: boolean): () => boolean {
  const openedAt = useRef(-Infinity);
  useEffect(() => {
    if (cardOpen) openedAt.current = performance.now();
  }, [cardOpen]);
  return useCallback(() => performance.now() - openedAt.current < SEND_GUARD_MS, []);
}
