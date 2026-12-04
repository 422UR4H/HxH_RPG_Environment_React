import { useState } from "react";
import { MOTION_CLOSE_MS, MOTION_FALLBACK_MS, MOTION_OPEN_MS } from "../../styles/motion";
import { useClosingFallback } from "../../hooks/useClosingFallback";
import { prefersReducedMotion } from "../../utils/prefersReducedMotion";
import type { AsideMode, AsideWidthPhase } from "./MatchStageTemplate.types";

/**
 * A alternância de largura do Histórico (200 <-> 280) com movimento. `mode` é o modo pedido (o último
 * aberto); `drawn` é o modo que a coluna DESENHA: ao reduzir, segura `expandedOverDocked` (célula de
 * 200 com a superfície de 280 por cima) até o fim do movimento e só então vira `docked`. De `expanded`
 * (sem coluna) para `docked` a célula de 200 entra por baixo da superfície no começo e a superfície
 * reduz igual. Só anima quando `animate` é verdadeiro: o chamador o liga apenas para a troca que veio do
 * botão de largura ou do toque fora, com o Histórico já aberto e parado. Qualquer outra troca (virar a
 * tela normaliza o modo; reabrir depois de uma troca com ele fechado) vai direto ao fim, assim como outra
 * troca com o movimento em curso (sem ficar presa nem deslocada) e `prefers-reduced-motion`.
 */
export function useAsideWidthMotion(mode: AsideMode, animate: boolean) {
  const [prev, setPrev] = useState(mode);
  const [drawn, setDrawn] = useState(mode);
  const [phase, setPhase] = useState<AsideWidthPhase>(null);
  if (mode !== prev) {
    setPrev(mode);
    const play = animate && phase === null && !prefersReducedMotion();
    if (play && prev === "docked" && mode === "expandedOverDocked") {
      setDrawn(mode);
      setPhase("widen");
    } else if (play && mode === "docked" && (prev === "expandedOverDocked" || prev === "expanded")) {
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
