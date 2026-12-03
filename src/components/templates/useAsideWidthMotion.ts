import { useState } from "react";
import { MOTION_CLOSE_MS, MOTION_FALLBACK_MS, MOTION_OPEN_MS } from "../../styles/motion";
import { useClosingFallback } from "../../hooks/useClosingFallback";
import { prefersReducedMotion } from "../../utils/prefersReducedMotion";
import type { AsideMode } from "./MatchStageTemplate.types";

/** Ampliar entra deslizando os 80 px a mais; reduzir os devolve antes de a coluna voltar a 200. */
export type AsideWidthPhase = "widen" | "narrow" | null;

/**
 * A alternância de largura do Histórico (200 <-> 280) com movimento. `mode` é o modo pedido (o último
 * aberto); `drawn` é o modo que a coluna DESENHA: ao reduzir, segura `expandedOverDocked` (célula de
 * 200 com a superfície de 280 por cima) até o fim do movimento e só então vira `docked`. De `expanded`
 * (sem coluna) para `docked` a célula de 200 entra por baixo da superfície no começo e a superfície
 * reduz igual. Outra troca com o movimento em curso vai direto ao fim (sem ficar presa nem deslocada),
 * e com `prefers-reduced-motion` tudo é no ato. Trocas que não são esses dois botões (virar a tela)
 * também são no ato.
 */
export function useAsideWidthMotion(mode: AsideMode) {
  const [prev, setPrev] = useState(mode);
  const [drawn, setDrawn] = useState(mode);
  const [phase, setPhase] = useState<AsideWidthPhase>(null);
  if (mode !== prev) {
    setPrev(mode);
    const animate = phase === null && !prefersReducedMotion();
    if (animate && prev === "docked" && mode === "expandedOverDocked") {
      setDrawn(mode);
      setPhase("widen");
    } else if (animate && mode === "docked" && (prev === "expandedOverDocked" || prev === "expanded")) {
      setDrawn("expandedOverDocked");
      setPhase("narrow");
    } else {
      setDrawn(mode);
      setPhase(null);
    }
  }
  const settle = () => {
    setDrawn(mode);
    setPhase(null);
  };
  // Rede: se o `animationend` não chegar (a coluna fechou no meio e saiu do layout), a coluna não fica presa.
  useClosingFallback(phase !== null, settle, Math.max(MOTION_OPEN_MS, MOTION_CLOSE_MS) + MOTION_FALLBACK_MS);
  return { drawn, phase, settle };
}
