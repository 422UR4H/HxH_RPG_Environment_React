import { colors } from "./tokens";

/**
 * O relevo da peça (sombra no alto do avatar, brilho embaixo), a fonte única do tabuleiro (textura do
 * Pixi, `avatarTexture.ts`) e do `PieceIcon` (CSS). Cada camada é um degradê radial de centro
 * deslocado, em frações do raio: positivo desce o centro e engrossa o anel em cima. De baixo para cima.
 */
export const PIECE_RELIEF_LAYERS: Array<{ color: string; offsetY: number; blur: number }> = [
  { color: colors.overlayDark, offsetY: 0.1, blur: 0.1 },
  { color: colors.overlaySoft, offsetY: 0.1, blur: 0.14 },
  { color: colors.overlayHighlight, offsetY: -0.1, blur: 0.1 },
  { color: colors.overlayHighlightFaint, offsetY: -0.1, blur: 0.2 },
];

/**
 * A textura do tabuleiro é desenhada com raio + 1 px e cortada no raio (~20 px numa casa de 64): o que
 * se vê é o desenho 5% maior, sem a beirada mais escura.
 */
const BOARD_OVERDRAW = 1.05;

const pct = (n: number) => `${Number((n * 100).toFixed(2))}%`;

/** O mesmo desenho como `background` de um disco quadrado (tudo em %, escala com o tamanho). */
export const pieceReliefBackground = [...PIECE_RELIEF_LAYERS]
  // No CSS a primeira camada é a de cima.
  .reverse()
  .map(({ color, offsetY, blur }) => {
    const radius = pct((BOARD_OVERDRAW * (1 + blur)) / 2);
    const start = pct((1 - blur) / (1 + blur));
    return `radial-gradient(${radius} ${radius} at 50% ${pct((1 + BOARD_OVERDRAW * offsetY) / 2)}, transparent ${start}, ${color} 100%)`;
  })
  .join(", ");
