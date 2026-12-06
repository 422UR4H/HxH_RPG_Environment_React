/**
 * Medidas das barras a partir do raio da casa na tela. A peça desenhada tem 0,9 do
 * inradius (diâmetro 1,8 × raio); a barra mede 0,8 da casa e engrossa com a peça.
 */
export function vitalBarsLayout(radius: number) {
  const pieceD = 1.8 * radius;
  const thickness = Math.max(5, Math.round(0.1 * pieceD));
  const gap = Math.max(2, Math.round(0.4 * Math.max(5, Math.round(0.08 * pieceD))));
  return { width: 1.6 * radius, thickness, gap, radius: Math.max(3, Math.round(thickness * 0.6)) };
}
