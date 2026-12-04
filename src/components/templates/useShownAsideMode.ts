import { useState } from "react";
import type { AsideMode } from "./MatchStageTemplate.types";

/**
 * O modo em que o Histórico está DESENHADO: o atual enquanto aberto; fechado, o último em que esteve
 * aberto. Enquanto a saída anima, nada nele (largura, rótulos, aba) pode mudar para o `closed`.
 * Só vale para quem desenha a coluna (ela some do layout ao fim da saída); quem decide interação
 * (véu, soltura) lê o modo real.
 */
export function useShownAsideMode(mode: AsideMode): AsideMode {
  const [last, setLast] = useState<AsideMode>(mode);
  if (mode !== "closed" && mode !== last) setLast(mode);
  return mode === "closed" ? last : mode;
}
