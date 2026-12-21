import { alpha, colors } from "../../styles/tokens";
import type { DiagramColor } from "./diagramColor";
import type { DiagramGeometry } from "./geometry";
import { CORE_LINE_WIDTH, CORE_SOFT_LINE_WIDTH } from "./glowLayers";
import { createTextures } from "./ignitionTextures";
import { beadLight, createTimeline } from "./ignitionTimeline";

const TURN = 2 * Math.PI;
const HALO_SIZE = 172;
const HALO_EXTENT = 1440;
const LIGHT = colors.diagramLight;
const SOFT_LIGHT = alpha(LIGHT, 0.23);

/** Mesmo encaixe centralizado do viewBox do SVG, nas duas resoluções. */
function clear(ctx: CanvasRenderingContext2D, scale: number) {
  const { width, height } = ctx.canvas;
  ctx.resetTransform();
  ctx.clearRect(0, 0, width, height);
  ctx.setTransform(scale, 0, 0, scale, width / 2 - 640 * scale, height / 2 - 512 * scale);
}

/** O chamador controla o relógio e o tamanho do canvas em pixels físicos. */
export function createIgnition(canvas: HTMLCanvasElement, geometry: DiagramGeometry, color: DiagramColor) {
  const screen = canvas.getContext("2d");
  if (!screen || typeof Path2D === "undefined") return;
  const glow = document.createElement("canvas");
  glow.width = glow.height = HALO_SIZE;
  const low = glow.getContext("2d");
  if (!low) return;
  const images = createTextures(color);
  if (!images) return;
  const { lines, arcs, arrows, beads, duration, total } = createTimeline(geometry);
  const pointers = arrows.map(({ d, start }) => ({ path: new Path2D(d), start }));
  const segments = lines.map(line => {
    const dx = line.to.x - line.from.x, dy = line.to.y - line.from.y;
    return { ...line, dx, dy, length: Math.hypot(dx, dy), angle: Math.atan2(dy, dx) };
  });

  const lamp = (x: number, y: number, r: number, scale: number) => {
    const image = images.lamp(r);
    const half = 280 * scale;
    if (image && half > 0) low.drawImage(image, x - half, y - half, 2 * half, 2 * half);
  };

  const draw = (ms: number) => {
    // No contato, completar o traço sob a bolinha sem avançar o relógio dos brilhos.
    const closed = ms >= duration;
    const time = Math.max(0, Math.min(duration, ms));
    const trace = closed ? total : time;
    clear(low, HALO_SIZE / HALO_EXTENT);
    const trail = new Path2D();
    const inner = new Path2D();
    const heads: { x: number; y: number }[] = [];

    const tip = (x: number, y: number, angle: number) => {
      const { cap } = images;
      low.save();
      low.translate(x, y);
      low.rotate(angle);
      low.drawImage(cap, cap.width / 2, 0, cap.width / 2, cap.height, -0.6, -180, 181, 360);
      low.restore();
      heads.push({ x, y });
    };

    for (const { from, start, end, dx, dy, length, angle } of segments) {
      if (trace < start) continue;
      const progress = Math.min(1, (trace - start) / (end - start));
      const x = from.x + dx * progress, y = from.y + dy * progress;
      low.save();
      low.translate(from.x, from.y);
      low.rotate(angle);
      low.drawImage(images.strip, 0, -180, length * progress, 360);
      low.restore();
      trail.moveTo(from.x, from.y);
      trail.lineTo(x, y);
      if (progress < 1) tip(x, y, angle);
    }

    for (const { cx, cy, radius, angle, span, start, end } of arcs) {
      if (trace <= start) continue;
      const progress = Math.min(1, (trace - start) / (end - start));
      const finish = angle + progress * span;
      const half = radius + 180;
      const image = images.arc(radius);
      if (image) {
        low.save();
        low.translate(cx, cy);
        low.beginPath();
        low.moveTo(0, 0);
        low.arc(0, 0, half, angle, finish);
        low.closePath();
        low.clip();
        low.drawImage(image, -half, -half, half * 2, half * 2);
        low.restore();
      }
      const path = span === TURN ? trail : inner;
      path.moveTo(cx + radius * Math.cos(angle), cy + radius * Math.sin(angle));
      path.arc(cx, cy, radius, angle, finish);
      if (progress < 1) tip(cx + radius * Math.cos(finish), cy + radius * Math.sin(finish), finish + Math.PI / 2);
    }

    for (const { x, y } of heads) lamp(x, y, 14.93, 0.37);
    const centers = new Path2D();
    for (const bead of beads) {
      const light = beadLight(bead, time);
      if (!light) continue;
      const { x, y, r } = bead.node;
      const { scale, halo, power, size } = light;
      lamp(x, y, r, halo);
      if (power > 0) {
        low.save();
        if (color !== "physical") low.globalCompositeOperation = "lighter";
        low.globalAlpha = 0.83 * power;
        low.drawImage(images.flare, x - size, y - size, size * 2, size * 2);
        low.restore();
      }
      centers.moveTo(x, y);
      centers.arc(x, y, r * 0.51 * scale, 0, TURN);
    }

    clear(screen, Math.min(canvas.width / 1280, canvas.height / 1024));
    screen.drawImage(glow, -80, -208, HALO_EXTENT, HALO_EXTENT);
    const remaining = duration - time;
    // No contato a sobreposição ao desenho definitivo substitui o reforço do halo.
    // No Nen, o anel inteiro já está aceso ao voltar para Shu. Reforçá-lo
    // antes do contato pode mostrar um primeiro clarão antes do pico.
    if (color !== "nen" && !closed && remaining < 32) {
      screen.save();
      if (color !== "physical") screen.globalCompositeOperation = "screen";
      screen.globalAlpha = 1 - remaining / 32;
      screen.drawImage(glow, -80, -208, HALO_EXTENT, HALO_EXTENT);
      screen.restore();
    }
    screen.fillStyle = LIGHT;
    screen.fill(centers);
    screen.lineCap = screen.lineJoin = "round";
    screen.lineWidth = CORE_SOFT_LINE_WIDTH;
    screen.strokeStyle = SOFT_LIGHT;
    screen.stroke(trail);
    screen.lineWidth = CORE_LINE_WIDTH;
    screen.strokeStyle = LIGHT;
    screen.stroke(trail);
    screen.lineWidth = 2.3;
    screen.stroke(inner);
    for (const { path, start } of pointers) {
      if (trace <= start) continue;
      screen.globalAlpha = Math.min(1, (trace - start) / (total * 0.025));
      screen.fill(path);
    }
    screen.globalAlpha = 1;
    return closed;
  };
  return { duration, draw };
}
