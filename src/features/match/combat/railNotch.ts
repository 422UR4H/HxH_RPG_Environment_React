// Geometria do rodapé aberto (o recorte aprovado no mockup do painel de ação, em px).
import { PLAYER_RAIL_HEIGHT, RAIL_BAR_HEIGHT } from "../../../components/templates/cardSheet";

/** Distância do topo da barra até o centro do botão. */
export const ORB_CENTER_Y = PLAYER_RAIL_HEIGHT - RAIL_BAR_HEIGHT;
/** Diâmetro do botão redondo "Enviar ação". */
export const ORB_SIZE = 48;

/** Raio do "U" do recorte: o do botão (24) mais 7 de folga, igual em toda a volta. */
export const NOTCH_RADIUS = 31;
/** A concordância entre o topo da barra e a parede do "U". */
const FILLET = 12;

/**
 * O contorno do rodapé num traço só, com o recorte em "U" no meio: concordância até a parede e
 * meia-volta por baixo do botão, cujo centro fica `ORB_CENTER_Y` abaixo do topo da barra.
 */
export function notchPath(width: number, height: number): string {
  const cx = width / 2;
  const left = cx - NOTCH_RADIUS;
  const right = cx + NOTCH_RADIUS;
  return (
    `M0,0 H${left - FILLET} Q${left},0 ${left},${ORB_CENTER_Y} ` +
    `A${NOTCH_RADIUS},${NOTCH_RADIUS} 0 0 0 ${right},${ORB_CENTER_Y} Q${right},0 ${right + FILLET},0 H${width} V${height} H0 Z`
  );
}
