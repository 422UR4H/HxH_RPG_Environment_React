import { alpha, colors } from "../../styles/tokens";
import { blurredDisc } from "./featherProfile";
import { GLOW_LAYERS } from "./glowLayers";

// Aproximação de Abramowitz e Stegun 7.1.26 para a integral da gaussiana na faixa da linha.
function erf(x: number) {
  const t = 1 / (1 + 0.3275911 * Math.abs(x));
  const poly = ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t;
  return Math.sign(x) * (1 - poly * Math.exp(-x * x));
}

const profiles = new Map<number, { distance: number; opacity: number }[]>();

// Raio zero é a linha. Compor a cobertura das quatro camadas na opacidade média
// permite usar a mesma luz durante todo o traçado sem desfocar nada por quadro.
export function haloProfile(radius: number) {
  const cached = profiles.get(radius);
  if (cached) return cached;
  const profile = Array.from({ length: 61 }, (_, i) => {
    const distance = (radius ? 280 : 180) * (i / 60) ** 1.5;
    let transmission = 1;
    for (const { blur, line, ring, hi, lo } of GLOW_LAYERS) {
      const sigma = Math.SQRT2 * blur;
      const coverage = radius ? blurredDisc(distance, radius * ring, blur)
        : (erf((line / 2 + distance) / sigma) + erf((line / 2 - distance) / sigma)) / 2;
      transmission *= 1 - coverage * (hi + lo) / 2;
    }
    return { distance, opacity: Math.round((1 - transmission) * 255) / 255 };
  });
  profiles.set(radius, profile);
  return profile;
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
