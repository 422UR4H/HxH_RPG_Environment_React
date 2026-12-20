import type { Viewport } from "pixi-viewport";
import type { BgImage, GridShape } from "../../../types/tacticalMap";
import { gridLocalBounds } from "../utils/coords";
import { cellPitch } from "../utils/focusFrame";

export type CameraRole = "player" | "master";

const CLOSE_UP_CELLS = 3;

function gridRect(grid: GridShape) {
  const { minX, minY, maxX, maxY } = gridLocalBounds(grid);
  return {
    x: minX + (grid.originX ?? 0), y: minY + (grid.originY ?? 0),
    width: maxX - minX, height: maxY - minY, rotation: grid.rotation,
  };
}

function constrain(value: number, radius: number) {
  const limit = Math.max(0, radius);
  return Math.max(-limit, Math.min(limit, value));
}

export function cameraLimits(role: CameraRole, grid: GridShape, bg: BgImage, width: number, height: number) {
  const image = bg?.url && bg.width > 0 && bg.height > 0 ? bg : null;
  const map = image ?? gridRect(grid);
  // Sem imagem, desfaz a compressão vertical da grade antes de desfazer a rotação.
  const skew = image ? 1 : grid.skewRatio;
  if (width <= 0 || height <= 0 || map.width <= 0 || map.height <= 0) return null;

  // BgLayer gira a imagem pelo centro. Projetar a tela nos eixos da imagem evita
  // mostrar os cantos vazios que sobrariam usando sua caixa alinhada à tela.
  const angle = map.rotation * Math.PI / 180;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const spanX = Math.abs(c) * width + Math.abs(s) * height / skew;
  const spanY = Math.abs(s) * width + Math.abs(c) * height / skew;
  const cx = map.x + map.width / 2;
  const cy = map.y + map.height / 2;
  const extent = role === "master" ? 2 : 1;
  const w = map.width * extent;
  const h = map.height * extent;
  const minScale = Math.max(spanX / w, spanY / h);
  const pitch = cellPitch(grid);
  const maxScale = Math.max(minScale, Math.min(width / pitch.x, height / pitch.y) / CLOSE_UP_CELLS);

  // Em pixels, limita o deslocamento do centro nos dois eixos e volta à tela.
  function pan(x: number, y: number, scale: number) {
    const left = width / 2 - cx * scale;
    const top = height / 2 - cy * scale;
    const dx = x - left;
    const dy = (y - top) / skew;
    const u = constrain(c * dx + s * dy, (w * scale - spanX) / 2);
    const v = constrain(c * dy - s * dx, (h * scale - spanY) / 2);
    return { x: left + c * u - s * v, y: top + (s * u + c * v) * skew };
  }

  const zoom = (scale: number) => Math.min(maxScale, Math.max(minScale, scale));
  return { minScale, maxScale, pan, zoom };
}

type Limits = ReturnType<typeof cameraLimits>;

export function constrainPan(vp: Viewport, limits: Limits) {
  if (!limits) return;
  const { x, y } = limits.pan(vp.x, vp.y, vp.scale.x);
  vp.position.set(x, y);
}

export function bindCamera(
  vp: Viewport, limits: Limits, reportScale: (scale: number) => void, onGesture: () => void,
) {
  if (limits) {
    const scale = limits.zoom(vp.scale.x);
    if (scale !== vp.scale.x) vp.setZoom(scale, true);
    constrainPan(vp, limits);
    reportScale(scale);
  }

  // Roda e pinça emitem zoomed ANTES de compensar o pivô e moved depois.
  // Corrigir a escala primeiro mantém o ponto sob o cursor estável no limite.
  const zoomed = () => {
    onGesture();
    if (limits) vp.scale.set(limits.zoom(vp.scale.x));
    reportScale(vp.scale.x);
  };
  const moved = () => constrainPan(vp, limits);
  vp.on("zoomed", zoomed);
  vp.on("moved", moved);
  return () => {
    vp.off("zoomed", zoomed);
    vp.off("moved", moved);
  };
}
