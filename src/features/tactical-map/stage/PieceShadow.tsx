import { useCallback, useEffect, useRef } from "react";
import { useApplication, useTick } from "@pixi/react";
import { BlurFilter, Graphics, Matrix, Rectangle } from "pixi.js";
import type { Renderer, Sprite, Texture } from "pixi.js";
import { colors } from "../../../styles/tokens";
import { toPixi } from "../../../styles/pixi";

// A sombra da peça: um círculo borrado. O `BlurFilter` (quality 4) rodava a cada quadro em cada
// peça; aqui ele roda uma vez por (raio na tela, alpha, blur, resolução) e o resultado vira uma
// textura compartilhada entre as peças iguais.
//
// O borrão do filtro é medido em pixels da TELA, não do mundo: com zoom 2× o círculo dobra e o
// borrão não. Por isso a textura é gerada no tamanho que a sombra tem na tela e o sprite é
// desescalado pelo zoom; zoom novo = textura nova (no próximo quadro, antes do desenho). Parado,
// nada é refeito — e o visual é o mesmo do filtro em qualquer zoom e densidade de tela.

type ShadowEntry = { texture: Texture; refs: number };
type HeldShadow = { key: string; release: () => void };

const cacheByRenderer = new WeakMap<Renderer, Map<string, ShadowEntry>>();
const SHADOW_COLOR = toPixi(colors.mapPieceShadow);
const scratch = new Matrix();

const shadowKey = (screenRadius: number, alpha: number, blur: number, resolution: number) =>
  `${screenRadius}|${alpha}|${blur}|${resolution}`;

// Margem (px de tela) em volta do círculo: cabe o rabo do borrão inteiro (~3,3× a força em quality 4).
const marginFor = (blur: number) => Math.ceil(blur * 6) + 4;

function acquireShadow(renderer: Renderer, screenRadius: number, alpha: number, blur: number): HeldShadow & { texture: Texture } {
  let cache = cacheByRenderer.get(renderer);
  if (!cache) {
    cache = new Map();
    cacheByRenderer.set(renderer, cache);
  }
  const key = shadowKey(screenRadius, alpha, blur, renderer.resolution);
  let entry = cache.get(key);
  if (!entry) {
    // O mesmo desenho e o mesmo filtro de antes, só que fora do quadro e uma vez.
    const g = new Graphics();
    g.setFillStyle({ color: SHADOW_COLOR, alpha });
    g.circle(0, 0, screenRadius);
    g.fill();
    const filter = new BlurFilter({ strength: blur, quality: 4 });
    filter.padding = 80;
    g.filters = [filter];
    const half = Math.ceil(screenRadius) + marginFor(blur);
    const texture = renderer.generateTexture({
      target: g,
      frame: new Rectangle(-half, -half, half * 2, half * 2),
      resolution: renderer.resolution,
    });
    g.destroy();
    filter.destroy();
    entry = { texture, refs: 0 };
    cache.set(key, entry);
  }
  entry.refs += 1;
  const held = entry;
  const map = cache;
  return {
    key,
    texture: held.texture,
    release: () => {
      held.refs -= 1;
      if (held.refs > 0) return;
      map.delete(key);
      // O app (e com ele a textura) pode já ter sido destruído ao desmontar o mapa.
      if (!held.texture.destroyed) held.texture.destroy(true);
    },
  };
}

type Props = {
  /** Raio da sombra em unidades do mundo (as do mapa). */
  radius: number;
  alpha: number;
  /** Força do borrão, em px de tela (como no `BlurFilter`). */
  blur: number;
  /** Centro da sombra, relativo à peça. */
  y: number;
};

export default function PieceShadow({ radius, alpha, blur, y }: Props) {
  const { app } = useApplication();
  const spriteRef = useRef<Sprite | null>(null);
  const heldRef = useRef<HeldShadow | null>(null);

  // Roda no ticker, antes do desenho do quadro (o render do app tem prioridade menor).
  const sync = useCallback(() => {
    const sprite = spriteRef.current;
    const renderer = app?.renderer;
    if (!sprite?.parent || !renderer) return;
    const m = sprite.parent.getGlobalTransform(scratch, false);
    const scale = Math.hypot(m.a, m.b);
    if (!scale) return;
    const screenRadius = radius * scale;
    const key = shadowKey(screenRadius, alpha, blur, renderer.resolution);
    if (heldRef.current?.key !== key) {
      const next = acquireShadow(renderer, screenRadius, alpha, blur);
      sprite.texture = next.texture;
      heldRef.current?.release();
      heldRef.current = next;
    }
    sprite.scale.set(1 / scale);
  }, [app, radius, alpha, blur]);
  useTick(sync);

  useEffect(
    () => () => {
      heldRef.current?.release();
      heldRef.current = null;
    },
    [],
  );

  return <pixiSprite ref={spriteRef} anchor={0.5} x={0} y={y} />;
}
