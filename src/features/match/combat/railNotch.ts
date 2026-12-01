// Geometria do rodapé aberto (o recorte aprovado no mockup do painel de ação, em px).
import { RAIL_RAISE } from "../../../components/templates/MatchStageTemplate.styles";

/** Quanto o rodapé aberto sobe acima da barra de 56. */
export const NAV_RAISE = RAIL_RAISE;
/** Diâmetro do botão redondo "Enviar ação". */
export const ORB_SIZE = 48;

/** Raio do "U" do recorte: o do botão (24) mais 7 de folga, igual em toda a volta. */
export const NOTCH_RADIUS = 31;
/** A concordância entre o topo da barra e a parede do "U". */
const FILLET = 12;

/**
 * O contorno do rodapé num traço só, com o recorte em "U" no meio: concordância até a parede e
 * meia-volta por baixo do botão, cujo centro fica `NAV_RAISE` abaixo do topo levantado.
 */
export function notchPath(width: number, height: number): string {
  const cx = width / 2;
  const left = cx - NOTCH_RADIUS;
  const right = cx + NOTCH_RADIUS;
  return (
    `M0,0 H${left - FILLET} Q${left},0 ${left},${NAV_RAISE} ` +
    `A${NOTCH_RADIUS},${NOTCH_RADIUS} 0 0 0 ${right},${NAV_RAISE} Q${right},0 ${right + FILLET},0 H${width} V${height} H0 Z`
  );
}
