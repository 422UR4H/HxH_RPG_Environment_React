const ORDER = ["selected", "inspected", "target", "activeTurn"] as const;
type RingKind = typeof ORDER[number];

/** A espessura é limitada em px de tela. O Pixi desenha em unidades do mapa. */
export function pieceRings(slotRadius: number, zoom: number, enabled: Partial<Record<RingKind, boolean>>) {
  const kinds = ORDER.filter((kind) => enabled[kind]);
  const n = kinds.length;
  if (!n) return [];

  const diameter = 2 * slotRadius * zoom;
  const gap = Math.min(0.6, diameter * 0.005) / zoom;
  const stroke = Math.max(1.45, Math.min(3.5, diameter * 0.058 / n)) / zoom;
  // No zoom mínimo, afina os anéis antes de invadir o avatar (0,63 do raio).
  const outer = slotRadius - Math.min(1 / zoom, slotRadius * 0.04);
  const width = Math.min(stroke, (outer - slotRadius * 0.64 - (n - 1) * gap) / n);
  const frame = slotRadius * 0.9 * 0.96; // borda visível dentro do SVG de gungi
  const inner = Math.min(frame, outer - n * width - (n - 1) * gap);
  return kinds.map((kind, i) => ({ kind, width, radius: inner + width / 2 + i * (width + gap) }));
}
