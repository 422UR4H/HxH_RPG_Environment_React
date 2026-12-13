import styled, { keyframes } from "styled-components";
import type { TableEvent } from "../combat/combatReducer";
import type { StatusGain } from "./usePlayerStatusNotices";
import { useEdgeGlow } from "./useEdgeGlow";
import { alpha } from "../../../styles/tokens";

// Curva (R9), uma vez só: sobe a 1 em 0,15 s e some em 3,2 s, devagar no começo da descida.
const RISE_S = 0.15;
const FADE_S = 3.2;
const TOTAL_S = RISE_S + FADE_S;
const FADE_CURVE = "cubic-bezier(.25, 0, .55, 1)";

const flash = keyframes`
  0% { opacity: 0; animation-timing-function: linear; }
  ${(RISE_S / TOTAL_S) * 100}% { opacity: 1; animation-timing-function: ${FADE_CURVE}; }
  100% { opacity: 0; }
`;

/** Com `prefers-reduced-motion: reduce` não há pico: começa em 0,6 e some em 3,2 s. */
const flashReduced = keyframes`
  from { opacity: 0.6; }
  to { opacity: 0; }
`;

/**
 * O palco inteiro, do header ao footer (`inset: 0` no `StageZone`; irmã do `CanvasWrapper`). NUNCA encurta pela
 * ficha, pela bottom sheet da ação nem pelo cartão do pé: o brilho pisca por trás delas, e por isso não lê
 * `--stage-bottom-inset` (um retângulo que acabasse numa linha reta acima da sheet ficava feio). O Histórico em
 * coluna recorta o próprio palco, então o brilho fica ao lado dele sem vazar para baixo.
 * z-index 25: abaixo das dicas (29), barra (30), pílula (40), cartão (45), avisos (50) e sheets (52+).
 * Não pega toque.
 */
const Glow = styled.div<{ $color: string; $reduced: boolean }>`
  position: absolute;
  inset: 0;
  z-index: 25;
  pointer-events: none;
  opacity: 0;
  box-shadow: inset 0 0 22px 7px ${(p) => p.$color}, inset 0 0 70px 18px ${(p) => alpha(p.$color, 0.55)};
  animation: ${(p) => (p.$reduced ? flashReduced : flash)} ${(p) => (p.$reduced ? FADE_S : TOTAL_S)}s
    ${(p) => (p.$reduced ? FADE_CURVE : "linear")} 1 forwards;
`;

type Props = {
  /** O último ganho de status do jogador (`usePlayerStatusNotices`). */
  gain: StatusGain | null;
  events: readonly TableEvent[];
  myActorIds: ReadonlySet<string>;
};

/** Luz de uma piscada só na borda do mapa: ganho de status (cor do status) ou dano (vermelho de vida). */
export default function MapEdgeGlow({ gain, events, myActorIds }: Props) {
  const glow = useEdgeGlow(gain, events, myActorIds);
  if (!glow) return null;
  return (
    <Glow
      key={glow.seq}
      data-testid="map-edge-glow"
      data-color={glow.color}
      data-motion={glow.reduced ? "reduced" : "full"}
      aria-hidden="true"
      $color={glow.color}
      $reduced={glow.reduced}
    />
  );
}
