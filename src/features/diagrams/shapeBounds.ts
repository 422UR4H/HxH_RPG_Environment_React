import type { DiagramShape } from "./geometry";

export interface Bounds {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

// Caixa que contém a forma (folgada, nunca menor): serve para o GlowDiagram saber se uma seta ou
// um arco do Nen alcança a região de uma bolinha. Curvas ficam dentro do casco dos pontos de
// controle; arco curto cresce pela flecha, arco grande pelo raio.
export function shapeBounds(shape: DiagramShape): Bounds {
  if (shape.kind === "ellipse") {
    return { x0: shape.cx - shape.rx, y0: shape.cy - shape.ry, x1: shape.cx + shape.rx, y1: shape.cy + shape.ry };
  }
  const b: Bounds = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  const add = (x: number, y: number, pad = 0) => {
    b.x0 = Math.min(b.x0, x - pad);
    b.y0 = Math.min(b.y0, y - pad);
    b.x1 = Math.max(b.x1, x + pad);
    b.y1 = Math.max(b.y1, y + pad);
  };
  const tokens = shape.d.match(/[a-zA-Z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g) ?? [];
  let i = 0;
  let cmd = "";
  let x = 0;
  let y = 0;
  let startX = 0;
  let startY = 0;
  // último ponto de controle (para o espelho de S e T) e o comando que o deixou
  let ctrlX = 0;
  let ctrlY = 0;
  let prev = "";
  const num = () => Number(tokens[i++]);
  // Quantos números cada comando consome por repetição.
  const arity: Record<string, number> = { m: 2, l: 2, h: 1, v: 1, c: 6, s: 4, q: 4, t: 2, a: 7, z: 0 };
  while (i < tokens.length) {
    if (/[a-zA-Z]/.test(tokens[i])) cmd = tokens[i++];
    const lower = cmd.toLowerCase();
    const rel = cmd !== cmd.toUpperCase();
    if (lower === "z") {
      x = startX;
      y = startY;
      prev = lower;
      continue;
    }
    const n = arity[lower];
    if (n === undefined) break;
    const v = Array.from({ length: n }, num);
    const px = (k: number) => (rel ? x : 0) + v[k];
    const py = (k: number) => (rel ? y : 0) + v[k];
    if (lower === "h") {
      x = (rel ? x : 0) + v[0];
    } else if (lower === "v") {
      y = (rel ? y : 0) + v[0];
    } else if (lower === "a") {
      const ex = px(5);
      const ey = py(6);
      const r = Math.max(Math.abs(v[0]), Math.abs(v[1]));
      const halfChord = Math.hypot(ex - x, ey - y) / 2;
      const bulge = v[3] || halfChord >= r ? r : r - Math.sqrt(r * r - halfChord * halfChord);
      add(x, y, bulge);
      add(ex, ey, bulge);
      x = ex;
      y = ey;
    } else {
      // S e T começam pelo espelho do controle anterior (ou pelo ponto atual, sem curva antes)
      const smooth =
        (lower === "s" && (prev === "c" || prev === "s")) || (lower === "t" && (prev === "q" || prev === "t"));
      const mirrorX = smooth ? 2 * x - ctrlX : x;
      const mirrorY = smooth ? 2 * y - ctrlY : y;
      if (lower === "s" || lower === "t") add(mirrorX, mirrorY);
      // pontos de controle e o ponto final (os pares vêm em sequência)
      for (let k = 0; k < n; k += 2) add(px(k), py(k + 1));
      if (lower === "c" || lower === "s" || lower === "q") {
        ctrlX = px(n - 4);
        ctrlY = py(n - 3);
      } else if (lower === "t") {
        ctrlX = mirrorX;
        ctrlY = mirrorY;
      }
      x = px(n - 2);
      y = py(n - 1);
      if (lower === "m") {
        startX = x;
        startY = y;
        cmd = rel ? "l" : "L"; // pares seguintes ao M são linhas
      }
    }
    add(x, y);
    prev = lower;
  }
  return b;
}
