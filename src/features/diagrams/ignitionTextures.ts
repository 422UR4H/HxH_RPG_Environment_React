import { alpha, colors } from "../../styles/tokens";
import { HUE, type DiagramColor } from "./diagramColor";

// [índice da amostra, alfa em 8 bits]. Zero é a linha, as outras chaves
// são os raios dos nós. Para cada perfil, o menor conjunto de paradas
// cuja interpolação difere no máximo 1/255 das 61 amostras originais.
// A fórmula e a conferência de todas as amostras ficam em ignition.test.ts.
const stopsByRadius: Record<number, readonly [number, number][]> = {
  0: [
    [0, 186], [4, 183], [7, 170], [12, 131], [16, 101], [21, 68], [25, 47], [26, 42], [30, 27],
    [33, 19], [39, 9], [47, 3], [60, 0],
  ],
  14.93: [
    [0, 241], [4, 239], [6, 232], [7, 226], [8, 217], [9, 204], [10, 188], [13, 127], [14, 110],
    [15, 95], [16, 82], [17, 71], [20, 45], [23, 28], [26, 17], [29, 10], [32, 6], [39, 1],
    [60, 0],
  ],
  28.05: [
    [0, 252], [10, 251], [13, 245], [15, 229], [16, 215], [19, 162], [20, 146], [23, 106], [25, 83],
    [26, 73], [29, 48], [31, 36], [34, 22], [38, 11], [42, 5], [48, 1], [60, 0],
  ],
  34.1: [
    [0, 253], [11, 252], [15, 248], [16, 244], [17, 236], [18, 225], [21, 178], [23, 149], [26, 111],
    [27, 99], [30, 69], [33, 46], [36, 29], [39, 18], [40, 15], [45, 6], [52, 1], [60, 0],
  ],
};

export function haloProfile(radius: number) {
  return stopsByRadius[radius].map(([i, opacity]) => ({
    distance: (radius ? 280 : 180) * (i / 60) ** 1.5,
    opacity: opacity / 255,
  }));
}

function texture(size: number, paint: (ctx: CanvasRenderingContext2D) => CanvasGradient) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = Math.ceil(size * 0.24);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.scale(canvas.width / size, canvas.height / size);
  ctx.translate(size / 2, size / 2);
  ctx.fillStyle = paint(ctx);
  ctx.fillRect(-size / 2, -size / 2, size, size);
  return canvas;
}

export function createTextures(color: DiagramColor) {
  const hue = HUE[color];
  function paint(gradient: CanvasGradient, radius = 0, mirrored = false) {
    for (const { distance, opacity } of haloProfile(radius)) {
      const color = alpha(hue, opacity);
      if (mirrored) {
        gradient.addColorStop((180 - distance) / 360, color);
        gradient.addColorStop((180 + distance) / 360, color);
      } else {
        gradient.addColorStop(distance / (radius ? 280 : 180), color);
      }
    }
    return gradient;
  }

  const strip = texture(360, ctx => paint(ctx.createLinearGradient(0, -180, 0, 180), 0, true));
  const cap = texture(360, ctx => paint(ctx.createRadialGradient(0, 0, 0, 0, 0, 180)));
  const flare = texture(420, ctx => {
    const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 210);
    // No físico, a mesma parada quente do núcleo em repouso. A luz branca
    // fica restrita ao filamento e ao centro para o halo não ficar rosa.
    const core = color === "physical" ? colors.diagramPhysicalWarm : colors.diagramLight;
    gradient.addColorStop(0, core);
    gradient.addColorStop(0.10, alpha(core, 245 / 255));
    gradient.addColorStop(0.18, alpha(core, 174 / 255));
    gradient.addColorStop(0.30, alpha(hue, 223 / 255));
    gradient.addColorStop(0.53, alpha(hue, 112 / 255));
    gradient.addColorStop(0.77, alpha(hue, 36 / 255));
    gradient.addColorStop(1, alpha(hue, 0));
    return gradient;
  });
  if (!strip || !cap || !flare) return;

  // Só os perfis numéricos sobrevivem à entrada. Os canvases saem junto com draw.
  const lamps = new Map<number, HTMLCanvasElement>();
  const arcs = new Map<number, HTMLCanvasElement>();
  function lamp(r: number) {
    if (!lamps.has(r)) {
      const image = texture(560, ctx => paint(ctx.createRadialGradient(0, 0, 0, 0, 0, 280), r));
      if (image) lamps.set(r, image);
    }
    return lamps.get(r);
  }
  function arc(r: number) {
    if (!arcs.has(r)) {
      const image = texture(2 * (r + 180), ctx => paint(ctx.createRadialGradient(0, 0, r - 180, 0, 0, r + 180), 0, true));
      if (image) arcs.set(r, image);
    }
    return arcs.get(r);
  }
  return { strip, cap, flare, lamp, arc };
}
