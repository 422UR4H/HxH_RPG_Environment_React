import { useState, type AnimationEvent } from "react";
import { MOTION_CLOSE_MS, MOTION_FALLBACK_MS, MOTION_OPEN_MS, type MotionPhase } from "../styles/motion";
import { prefersReducedMotion } from "../utils/prefersReducedMotion";
import { useClosingFallback } from "./useClosingFallback";

/**
 * Presença com entrada e saída animadas: o elemento fica montado (`mounted`) até a saída acabar.
 * `phase` diz qual animação aplicar ("enter" só depois de abrir, nunca na montagem já aberta nem ao
 * trocar de modo com ele aberto; "exit" ao fechar; `null` parado). Ligue `onAnimationEnd` no elemento
 * que anima e tire o toque dele em `closing`. Fechar e reabrir no meio cancela a saída. Com
 * `prefers-reduced-motion` não há fase: fechar desmonta no ato. `instant` (lido no instante da troca) também.
 */
export function usePresence(open: boolean, { instant = false }: { instant?: boolean } = {}) {
  const [prevOpen, setPrevOpen] = useState(open);
  const [phase, setPhase] = useState<MotionPhase>(null);
  if (open !== prevOpen) {
    setPrevOpen(open);
    const still = instant || prefersReducedMotion();
    setPhase(still ? null : open ? "enter" : "exit");
  }
  const settle = () => setPhase(null);
  useClosingFallback(phase === "exit", settle, MOTION_CLOSE_MS + MOTION_FALLBACK_MS);
  useClosingFallback(phase === "enter", settle, MOTION_OPEN_MS + MOTION_FALLBACK_MS);
  const onAnimationEnd = (e: AnimationEvent<HTMLElement>) => {
    if (e.target === e.currentTarget) settle();
  };
  return { mounted: open || phase === "exit", closing: phase === "exit", phase, onAnimationEnd, settle };
}
