import { MENTAL_GEOMETRY } from "./geometry";
import type { DiagramGeometry, DiagramNode } from "./geometry";

type Line = { from: DiagramNode; to: DiagramNode; start: number; end: number };
type Bead = { node: DiagramNode; start: number; peak?: number };
type Arc = { cx: number; cy: number; radius: number; angle: number; span: number; start: number; end: number };
type Arrow = { d: string; start: number };
const TURN = 2 * Math.PI;
const DIAMOND_MS = 850;
const NEN_MS = 1900;

function distance(a: DiagramNode, b: DiagramNode) {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

// O percurso mais curto toca a base primeiro. Usar o mesmo instante nos dois losangos
// evita que a diferença de comprimento das contas faça um deles fechar um quadro depois.
const [top, right, bottom, left] = MENTAL_GEOMETRY.nodes;
const shortest = Math.min(...[left, right].map(side => distance(top, side) + distance(side, bottom)));
const CONTACT_MS = DIAMOND_MS * (1 - bottom.r / shortest);

// Circunferência pelos dois nós e pelo ponto intermediário da seta do SVG.
function arcThrough(from: Bead, to: Bead, x: number, y: number): Arc {
  const ax = from.node.x - x, ay = from.node.y - y;
  const bx = to.node.x - x, by = to.node.y - y;
  const det = 2 * (ax * by - ay * bx);
  const u = ax ** 2 + ay ** 2, v = bx ** 2 + by ** 2;
  const cx = x + (by * u - ay * v) / det;
  const cy = y + (ax * v - bx * u) / det;
  const radius = Math.hypot(from.node.x - cx, from.node.y - cy);
  const angle = Math.atan2(from.node.y - cy, from.node.x - cx);
  const span = (Math.atan2(to.node.y - cy, to.node.x - cx) - angle + TURN) % TURN;
  return { cx, cy, radius, angle, span, start: from.start, end: to.start };
}

export function createTimeline({ nodes, shapes }: DiagramGeometry) {
  const lines: Line[] = [];
  const arcs: Arc[] = [];
  const arrows: Arrow[] = [];
  const beads: Bead[] = nodes.map(node => ({ node, start: 0 }));
  const ring = shapes[0];
  if (ring?.kind !== "ellipse") {
    const [top, right, bottom, left, str, con, dex, cel] = beads;
    const routes = str ? [[top, str, left, cel, bottom], [top, con, right, dex, bottom]]
      : [[top, left, bottom], [top, right, bottom]];
    for (const route of routes) {
      const lengths = route.slice(1).map(({ node }, i) => distance(route[i].node, node));
      const total = lengths.reduce((sum, length) => sum + length, 0);
      let travelled = 0;
      lengths.forEach((length, i) => {
        const from = route[i], to = route[i + 1];
        travelled += length;
        to.start = DIAMOND_MS * travelled / total;
        lines.push({ from: from.node, to: to.node, start: from.start, end: to.start });
      });
    }
    bottom.peak = CONTACT_MS;
    bottom.start = CONTACT_MS - (DIAMOND_MS - CONTACT_MS) * 1.15;
    return { lines, arcs, arrows, beads, duration: CONTACT_MS, total: DIAMOND_MS };
  }

  const [ken, ryu, ren, gyo, ten, zts, shu, ine, en, kou] = beads;
  const { cx, cy, rx: radius } = ring;
  const angleOf = ({ node }: Bead) => Math.atan2(node.y - cy, node.x - cx);
  const angle = angleOf(shu);
  shu.start = 0.18 * NEN_MS;
  ren.start = 0.207 * NEN_MS;
  gyo.start = 0.503 * NEN_MS;
  zts.start = 0.586 * NEN_MS;
  const lap = NEN_MS - shu.start;
  for (const bead of [en, ken, ryu, kou, ine]) {
    bead.start = shu.start + lap * ((angleOf(bead) - angle + TURN) % TURN) / TURN;
  }
  function connect(from: Bead, to: Bead, start = from.start) {
    lines.push({ from: from.node, to: to.node, start, end: to.start });
  }
  connect(ten, shu);
  connect(ten, en, ren.start);
  connect(ren, en);
  connect(ren, ken);
  connect(gyo, ryu);
  connect(gyo, kou);
  connect(zts, kou);
  connect(zts, ine);
  arcs.push(arcThrough(ten, ren, 301, 493), arcThrough(ren, gyo, 630, 176));
  arcs.push({ cx, cy, radius, angle, span: TURN, start: shu.start, end: NEN_MS });

  function arrow(index: number, start: number) {
    const shape = shapes[index];
    if (shape.kind === "path") arrows.push({ d: shape.d, start });
  }
  arrow(6, ren.start * 0.45333);
  arrow(1, NEN_MS * 0.08);
  arrow(4, ren.start + (gyo.start - ren.start) * 0.446);
  arrow(2, zts.start + (ine.start - zts.start) * 0.449);

  // No contato a corda que falta percorrer mede o raio de Shu.
  const duration = NEN_MS - lap * Math.asin(shu.node.r / (2 * radius)) / Math.PI;
  return { lines, arcs, arrows, beads, duration, total: NEN_MS };
}

export function beadLight({ node, start, peak }: Bead, ms: number) {
  if (ms < start) return;
  const age = peak ? 60 * Math.min(1, (ms - start) / (peak - start)) : ms - start;
  const rise = Math.sin(Math.min(1, age / 60) * Math.PI / 2);
  const scale = peak ? rise : 1 - Math.max(0, 1 - age / 90) ** 3;
  const halo = peak ? scale : 0.24 + 0.76 * scale;
  const power = age < 60 ? rise : Math.max(0, 1 - (age - 60) / 885) ** 2;
  const spread = age < 60 ? age : 60 + (age - 60) / 3;
  const size = 6.3 * node.r * (0.67 + 0.42 * Math.min(1, spread / 135));
  return { scale, halo, power, size };
}
