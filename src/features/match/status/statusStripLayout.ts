/**
 * Medidas da faixa fechada de status sobre a peça. O quadradinho tem no mínimo os 20 px de antes
 * e, de perto, 20% da peça (diâmetro 1,8 × radius); com 4 itens a faixa fica da largura das
 * barras. Tudo na faixa escala por `scale` (variável CSS `--s`).
 */
export function statusStripLayout(radius: number): { chip: number; scale: number } {
  const chip = Math.max(20, Math.round(0.2 * 1.8 * radius));
  return { chip, scale: chip / 20 };
}
