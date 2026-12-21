export const STRIP_ICON_SIZE = 20;
export const STRIP_MAX_ICONS = 4;
export const STRIP_SPACING = 3;

/**
 * Toda casa do mesmo zoom tem a mesma capacidade, independentemente dos vizinhos.
 * Cada ícone ocupa um vão e a faixa tem mais um vão (padding), bordas de 1 px
 * em cada lado e deixa 4 px livres entre duas faixas adjacentes.
 */
export function statusStripLayout(radius: number) {
  const chip = Math.max(STRIP_ICON_SIZE, Math.round(0.2 * 1.8 * radius));
  // No extremo do zoom, até um ícone com o padding pode ser maior que a casa.
  const maxScale = Math.max(1, Math.floor(2 * radius) - 2) / (STRIP_ICON_SIZE + 2 * STRIP_SPACING);
  const scale = Math.min(chip / STRIP_ICON_SIZE, maxScale);
  const available = (2 * radius - 4 - 2) / scale - STRIP_SPACING;
  const slots = Math.floor(available / (STRIP_ICON_SIZE + STRIP_SPACING));
  return { chip, scale, limit: Math.max(1, Math.min(STRIP_MAX_ICONS, slots)) };
}
