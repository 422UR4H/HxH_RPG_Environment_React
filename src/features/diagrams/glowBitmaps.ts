import type { JSX } from "react";
import { alpha, colors } from "../../styles/tokens";
import { featherStops } from "./featherProfile";

// Os pedaços da luz do GlowDiagram como bitmaps. Cada pedaço é a luz da camada (o desfoque de todas as
// peças, o mesmo SVG) multiplicada pela máscara da região dele. Desenhado uma vez, em canvas, e guardado
// como BMP: o navegador só copia a imagem quando a ficha volta a aparecer, em vez de desfocar de novo
// cada pedaço (display: none apaga o que estava desenhado).

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Disco de borda esfumada (featherProfile), em unidades do viewBox. */
export interface Spot {
  cx: number;
  cy: number;
  radius: number;
  sigma: number;
}

/** A máscara de um pedaço: o disco que ele mostra (nenhum = tudo) menos os que ele esconde. */
export interface PartPlan {
  box: Box;
  show?: Spot;
  hide: Spot[];
}

/** A camada: a região desfocada e os pedaços, o resto primeiro e depois as bolinhas. */
export interface LayerPlan {
  box: Box;
  blur: number;
  parts: PartPlan[];
}

export interface Drawing {
  element: JSX.Element;
  plan: LayerPlan[];
}

/** Por camada, por pedaço: a imagem e a caixa (alinhada aos pixels do aparelho) onde ela vai. */
export type GlowImages = readonly (readonly { url: string; box: Box }[])[];

const FEATHER_REACH_SIGMAS = 3;
// Pixels por σ do desfoque da camada, no máximo (ver makeGlowImages).
export const PIXELS_PER_SIGMA = 4;

/**
 * Desenha os bitmaps. `markup`: as peças de cada camada (SVG), `defs`: os gradientes que elas usam,
 * `unitPx`: pixels do aparelho por unidade do viewBox, `whenShown`: espera o diagrama estar à vista (com
 * a ficha fechada o trabalho para). Sem canvas (jsdom), com erro ou cancelado: undefined.
 */
export async function makeGlowImages(
  plan: LayerPlan[],
  markup: string[],
  defs: string,
  unitPx: number,
  cancelled: () => boolean,
  whenShown: () => Promise<void> = async () => {},
): Promise<GlowImages | undefined> {
  if (!(unitPx > 0) || typeof document === "undefined") return undefined;
  const made: { url: string; box: Box }[][] = [];
  // tudo o que foi criado: sem chegar ao fim (cancelado, erro), nada fica preso na memória
  const created: string[] = [];
  // O perfil depende só dos dois raios. Reutilizá-lo no recorte e na
  // máscara inversa evita repetir a integração para cada bolinha.
  const profiles = new Map<string, ReturnType<typeof featherStops>>();
  // Ao cancelar, a desmontagem já liberou quem esperava. Ninguém acordaria uma espera nova.
  const waitIfActive = () => cancelled() ? undefined : whenShown();
  let finished = false;
  try {
    for (const [li, layer] of plan.entries()) {
      await nextTask();
      await waitIfActive();
      if (cancelled()) return undefined;
      // A luz desfocada não tem detalhe menor que uma fração do σ: as camadas largas são desenhadas
      // com menos pixels e o navegador as estica (a memória cai com o quadrado).
      const px = Math.min(unitPx, PIXELS_PER_SIGMA / layer.blur);
      const lb = layer.box;
      const lw = Math.ceil(lb.w * px);
      const lh = Math.ceil(lb.h * px);
      // a camada inteira desfocada, pelo mesmo SVG (o desfoque em linearRGB do navegador)
      const svg =
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${lb.x} ${lb.y} ${lw / px} ${lh / px}" width="${lw}" height="${lh}">` +
        `<style>line{stroke-linecap:round;fill:none}</style><defs>${defs}</defs>` +
        `<filter id="b" filterUnits="userSpaceOnUse" x="${lb.x}" y="${lb.y}" width="${lb.w}" height="${lb.h}"><feGaussianBlur stdDeviation="${layer.blur}"/></filter>` +
        `<g filter="url(#b)">${markup[li]}</g></svg>`;
      const light = await svgToCanvas(svg, lw, lh);
      if (!light || cancelled()) return undefined;
      const parts: { url: string; box: Box }[] = [];
      for (const part of layer.parts) {
        await nextTask();
        await waitIfActive();
        if (cancelled()) return undefined;
        // a caixa do pedaço na grade de pixels do bitmap da camada: copiar não reamostra
        const px0 = Math.floor((part.box.x - lb.x) * px);
        const py0 = Math.floor((part.box.y - lb.y) * px);
        const pw = Math.ceil((part.box.x + part.box.w - lb.x) * px) - px0;
        const ph = Math.ceil((part.box.y + part.box.h - lb.y) * px) - py0;
        const box = { x: lb.x + px0 / px, y: lb.y + py0 / px, w: pw / px, h: ph / px };
        const canvas = createCanvas(pw, ph);
        const mask = createCanvas(pw, ph);
        const context = canvas.getContext("2d", { willReadFrequently: true });
        const maskContext = mask.getContext("2d", { willReadFrequently: true });
        if (!context || !maskContext) return undefined;
        context.drawImage(light, -px0, -py0);
        // a máscara em alfa: mostra o disco (ou tudo, no resto) e tira os escondidos; as mesmas contas da
        // máscara SVG, então os pedaços continuam somando a luz inteira
        if (part.show) paintSpot(profiles, maskContext, part.show, box, px, "source-over");
        else {
          maskContext.fillStyle = colors.maskShow;
          maskContext.fillRect(0, 0, pw, ph);
        }
        part.hide.forEach((spot) => paintSpot(profiles, maskContext, spot, box, px, "destination-out"));
        context.globalCompositeOperation = "destination-in";
        context.drawImage(mask, 0, 0);
        const url = toBmpUrl(context.getImageData(0, 0, pw, ph));
        created.push(url);
        parts.push({ url, box });
        if (cancelled()) return undefined;
        // Decodificar aos poucos em vez de acordar todos os decodificadores
        // de uma vez no último quadro da geração.
        await decoded(url);
      }
      made.push(parts);
    }
    await waitIfActive();
    if (cancelled()) return undefined;
    finished = true;
    return made;
  } catch {
    return undefined;
  } finally {
    if (!finished) created.forEach((url) => URL.revokeObjectURL(url));
  }
}

// Uma fatia por vez. Mesmo em uma mesa ocupada há prazo para continuar.
const nextTask = () => new Promise<void>((resolve) => {
  if (typeof window.requestIdleCallback === "function") {
    window.requestIdleCallback(() => resolve(), { timeout: 24 });
  } else {
    setTimeout(resolve, 0);
  }
});

function paintSpot(
  profiles: Map<string, ReturnType<typeof featherStops>>,
  context: CanvasRenderingContext2D, spot: Spot, box: Box, unitPx: number, mode: GlobalCompositeOperation,
) {
  const key = `${spot.radius}/${spot.sigma}`;
  let profile = profiles.get(key);
  if (!profile) {
    profile = featherStops(spot.radius, spot.sigma);
    profiles.set(key, profile);
  }
  const { stops } = profile;
  const cx = (spot.cx - box.x) * unitPx;
  const cy = (spot.cy - box.y) * unitPx;
  const outer = (spot.radius + FEATHER_REACH_SIGMAS * spot.sigma) * unitPx;
  const gradient = context.createRadialGradient(cx, cy, 0, cx, cy, outer);
  stops.forEach((stop) => gradient.addColorStop(Math.min(1, stop.offset), alpha(colors.maskShow, stop.opacity)));
  context.globalCompositeOperation = mode;
  context.fillStyle = gradient;
  context.beginPath();
  context.arc(cx, cy, outer, 0, 2 * Math.PI);
  context.fill();
}

function createCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, width);
  canvas.height = Math.max(1, height);
  return canvas;
}

async function svgToCanvas(svg: string, width: number, height: number): Promise<HTMLCanvasElement | undefined> {
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await image.decode();
  const canvas = createCanvas(width, height);
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return undefined;
  context.drawImage(image, 0, 0, width, height);
  return canvas;
}

// BMP de 32 bits com alfa (cabeçalho V4), sem compressão: montar é imediato, o PNG (toBlob) levava
// segundos por pedaço.
export function encodeBmp({ width, height, data }: Pick<ImageData, "width" | "height" | "data">): ArrayBuffer {
  const header = 14 + 108;
  const buffer = new ArrayBuffer(header + width * height * 4);
  const view = new DataView(buffer);
  view.setUint16(0, 0x4d42, true); // "BM"
  view.setUint32(2, buffer.byteLength, true);
  view.setUint32(10, header, true);
  view.setUint32(14, 108, true);
  view.setInt32(18, width, true);
  view.setInt32(22, -height, true); // de cima para baixo
  view.setUint16(26, 1, true);
  view.setUint16(28, 32, true);
  view.setUint32(30, 3, true); // BI_BITFIELDS
  view.setUint32(34, width * height * 4, true);
  view.setUint32(54, 0x00ff0000, true);
  view.setUint32(58, 0x0000ff00, true);
  view.setUint32(62, 0x000000ff, true);
  view.setUint32(66, 0xff000000, true);
  view.setUint32(70, 0x73524742, true); // "sRGB"
  const pixels = new Uint8Array(buffer, header);
  for (let i = 0; i < data.length; i += 4) {
    pixels[i] = data[i + 2];
    pixels[i + 1] = data[i + 1];
    pixels[i + 2] = data[i];
    pixels[i + 3] = data[i + 3];
  }
  return buffer;
}

function toBmpUrl(image: ImageData): string {
  return URL.createObjectURL(new Blob([encodeBmp(image)], { type: "image/bmp" }));
}

async function decoded(url: string) {
  const image = new Image();
  image.src = url;
  await image.decode();
}
