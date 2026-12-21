import { alpha, colors } from "../../styles/tokens";

// Alfa em 8 bits, da origem até a borda do halo. A fórmula e a conferência
// de todas as amostras ficam em ignition.test.ts para poupar o primeiro quadro.
// A chave é o raio do nó em unidades do desenho. Zero representa a linha.
const opacityByRadius: Record<number, readonly number[]> = {
  0: [
    186, 186, 185, 184, 183, 180, 175, 170, 163, 156, 148, 139, 131, 123, 116, 108, 101, 94, 88, 81, 75,
    68, 62, 57, 52, 47, 42, 38, 34, 31, 27, 24, 22, 19, 17, 15, 14, 12, 11, 9, 8, 7,
    6, 6, 5, 4, 4, 3, 3, 2, 2, 2, 1, 1, 1, 1, 1, 0, 0, 0, 0,
  ],
  14.93: [
    241, 241, 241, 240, 239, 236, 232, 226, 217, 204, 188, 168, 148, 127, 110, 95, 82, 71, 62, 53, 45,
    39, 33, 28, 24, 20, 17, 14, 12, 10, 8, 7, 6, 5, 4, 3, 3, 2, 2, 1, 1, 1,
    1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  ],
  28.05: [
    252, 252, 252, 252, 252, 252, 252, 252, 252, 251, 251, 250, 248, 245, 238, 229, 215, 198, 180, 162, 146,
    132, 119, 106, 94, 83, 73, 64, 56, 48, 42, 36, 31, 26, 22, 19, 16, 14, 11, 10, 8, 7,
    5, 4, 4, 3, 2, 2, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  ],
  34.1: [
    253, 253, 253, 253, 253, 253, 253, 253, 253, 253, 252, 252, 252, 251, 250, 248, 244, 236, 225, 210, 194,
    178, 163, 149, 136, 123, 111, 99, 89, 79, 69, 61, 53, 46, 40, 34, 29, 25, 21, 18, 15, 13,
    11, 9, 8, 6, 5, 4, 3, 3, 2, 2, 1, 1, 1, 0, 0, 0, 0, 0, 0,
  ],
};

export function haloProfile(radius: number) {
  return opacityByRadius[radius].map((opacity, i) => ({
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

export function createTextures(hue: string) {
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
    gradient.addColorStop(0, colors.diagramLight);
    gradient.addColorStop(0.10, alpha(colors.diagramLight, 245 / 255));
    gradient.addColorStop(0.18, alpha(colors.diagramLight, 174 / 255));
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
