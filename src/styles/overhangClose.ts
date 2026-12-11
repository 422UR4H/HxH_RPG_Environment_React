import { css } from "styled-components";

/**
 * O X de fechar do site vaza para CIMA e para a DIREITA na mesma medida, e a medida é do desenho visível.
 *
 * Medição de `assets/icons/x-red.svg` (viewBox 203,65): o contorno do X vai de 0 a 203,65 nos dois eixos
 * (as pontas tocam as quatro bordas do viewBox), então não há folga transparente: a caixa do botão e o
 * desenho têm a mesma borda e o deslocamento da caixa é o do desenho.
 */
export const CLOSE_OVERHANG = 10;
/** Lado da caixa (e do desenho) do X padrão das janelas e gavetas. */
export const CLOSE_SIZE = 36;

type Anchor = {
  /** Quanto o desenho sobe acima da borda de cima do bloco de referência (px). */
  up?: number;
  /**
   * Quanto o desenho passa da borda direita do bloco de referência (px). Zero alinha com a borda; negativo
   * recua para dentro (use na borda da tela, onde não há para onde vazar: o valor é a margem direita do conteúdo).
   */
  out?: number;
};

/**
 * Ancora o X de fechar no canto superior direito do ancestral posicionado mais próximo. As medidas contam a
 * partir da borda de preenchimento dele: com borda de 1 px, some 1 px para o desenho ficar 10 px fora da borda visível.
 * Posicionamento absoluto: o X nunca muda a altura da caixa que o hospeda.
 */
export const closeAnchor = ({ up = CLOSE_OVERHANG, out = CLOSE_OVERHANG }: Anchor = {}) => css`
  position: absolute;
  top: ${-up}px;
  right: ${-out}px;
`;
