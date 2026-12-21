import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Assets, Circle, ImageSource, Texture } from "pixi.js";
import type { Container, FederatedPointerEvent } from "pixi.js";
import type { Graphics as PixiGraphics } from "pixi.js";
import gungiFrameUrl from "../../../assets/icons/gungi.svg";
import avatarPlaceholderUrl from "../../../assets/placeholder/avatar.png";
import type { GridShape, Piece, PieceIdentity } from "../../../types/tacticalMap";
import { slotToWorld, slotScreenInradius, stackOffsetToPx } from "../utils/coords";
import { getAvatarBlobUrl, getAvatarInsetShadowTexture } from "../utils/avatarTexture";
import PieceShadow from "./PieceShadow";
import { pieceRings } from "./pieceRings";
import { colors } from "../../../styles/tokens";
import { toPixi } from "../../../styles/pixi";

// Pixi Graphics wants numeric colors, not CSS hex strings — same conversion
// GridLayer already does for grid.color.
const toPixiColor = (hex: string) => parseInt(hex.replace("#", ""), 16);
const RING_COLORS = {
  selected: toPixiColor(colors.mapSelectionRing),
  target: toPixiColor(colors.mapTargetRing),
  inspected: toPixiColor(colors.mapInspectRing),
  activeTurn: toPixiColor(colors.mapActiveTurn),
};
const STACK_BADGE_BG = toPixiColor(colors.mapStackBadge);

// The frame SVG is rasterized once; 4× keeps it sharp at board zoom-in on a 3× screen.
const FRAME_RASTER_SCALE = 4;

// Escurece o avatar do Morto em 40%; o aro de gungi fica como está (tem brilho próprio).
const DEAD_VEIL_ALPHA = 0.4;

type PieceSpriteProps = {
  piece: Piece;
  grid: GridShape;
  vpScale: number;
  npc?: PieceIdentity;
  isSelected: boolean;
  isTarget?: boolean;
  /** Personagem morto: véu `shade` a 40% só sobre o avatar (o aro de gungi fica intacto; o relevo do avatar vai por cima do véu). */
  dimmed?: boolean;
  /** Whose turn is open — the outermost ring, so it reads even over a target ring. */
  isActiveTurn?: boolean;
  // F7 (M1): a piece the master (or player) is just looking at, not controlling as an
  // actor — a distinct ring so inspect never reads as "this is my actor now". Mutually
  // exclusive with isSelected in practice (callers never set both for the same piece),
  // but each draws its own ring independently, so nothing breaks if they briefly did.
  isInspected?: boolean;
  piecesInteractive?: boolean;
  onPointerDown: (piece: Piece, e: FederatedPointerEvent) => void;
  // Cascade (§7.2): dx/dy are a FRACTION of the slot's inradius (from
  // stackOffsets), converted here to px so the offset scales with grid size
  // like everything else PieceSprite draws (tokenRadius, zOffsetPx).
  offset?: { dx: number; dy: number };
  // Occupant count sharing this piece's slot. The ×N badge only ever renders
  // when the caller also says this is the top piece of that group.
  stackCount?: number;
  isTopOfStack?: boolean;
};

export default function PieceSprite({
  piece, grid, npc, isSelected, isTarget, dimmed, isActiveTurn, isInspected, piecesInteractive, onPointerDown,
  vpScale, offset, stackCount, isTopOfStack,
}: PieceSpriteProps) {
  const center = useMemo(() => slotToWorld(piece.coord.slot, grid), [piece.coord.slot, grid]);
  // 90% of the slot's inscribed-circle radius. Square keeps the original
  // 0.45·cellSize; hex tokens grow to fill their (much larger) cell by the same
  // proportion. See slotScreenInradius.
  const slotRadius = slotScreenInradius(grid);
  const tokenRadius = slotRadius * 0.9;
  const avatarRadius = tokenRadius * 0.7;
  const z = piece.coord.z;
  const zOffsetPx = z * 10;
  // §7.2: same mechanism as zOffsetPx above — a fraction of the slot converted
  // to px and added to the container's position — but for x/y cascade instead
  // of the z "height" shadow-offset. Shared with PiecesLayer's hold-progress
  // ring via stackOffsetToPx so the two positions can't drift apart.
  const { x: stackDx, y: stackDy } = stackOffsetToPx(offset, grid);
  const showStackBadge = !!isTopOfStack && (stackCount ?? 1) > 1;

  const drawStackBadge = useCallback(
    (g: PixiGraphics) => {
      g.clear();
      if (!showStackBadge) return;
      const r = tokenRadius * 0.32;
      const bx = tokenRadius - r * 0.3;
      const by = -zOffsetPx + tokenRadius - r * 0.3;
      g.setFillStyle({ color: STACK_BADGE_BG, alpha: 0.9 });
      g.circle(bx, by, r);
      g.fill();
    },
    [showStackBadge, tokenRadius, zOffsetPx],
  );

  const [avatarTexture, setAvatarTexture] = useState<Texture | null>(null);
  useEffect(() => {
    let cancelled = false;

    const makeTexture = (img: HTMLImageElement) =>
      // Mipmaps + linear filtering: avatars are far larger than their on-board size, and
      // plain minification of a large bitmap shimmers/aliases.
      new Texture({
        source: new ImageSource({ resource: img, autoGenerateMipmaps: true, scaleMode: "linear" }),
      });

    const loadImg = (src: string) =>
      new Promise<HTMLImageElement | null>((resolve) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = src;
      });

    const run = async () => {
      const externalUrl = npc?.avatarUrl ?? null;
      if (externalUrl) {
        // getAvatarBlobUrl fetches once with mode:"cors" and caches the
        // resulting blob URL. Blob URLs are same-origin → safe for WebGL.
        // All subsequent PieceSprites for the same NPC reuse the cached promise.
        const blobUrl = await getAvatarBlobUrl(externalUrl);
        if (cancelled) return;
        if (blobUrl) {
          const img = await loadImg(blobUrl);
          if (cancelled) return;
          if (img) { setAvatarTexture(makeTexture(img)); return; }
        }
      }
      if (cancelled) return;
      const img = await loadImg(avatarPlaceholderUrl);
      if (!cancelled) setAvatarTexture(img ? makeTexture(img) : null);
    };

    run();
    return () => { cancelled = true; };
  }, [npc?.avatarUrl]);

  const [frameTexture, setFrameTexture] = useState<Texture | null>(null);
  useEffect(() => {
    let cancelled = false;
    // The frame is an SVG: Pixi rasterizes it once, at `resolution`, so the default 1×
    // would be upscaled (blocky) on dense screens and when zoomed in on the board.
    Assets.load({ src: gungiFrameUrl, data: { resolution: FRAME_RASTER_SCALE } })
      .then((t: Texture) => { if (!cancelled) setFrameTexture(t); })
      .catch(() => { if (!cancelled) setFrameTexture(null); });
    return () => { cancelled = true; };
  }, []);

  const shadowRadius = z > 0 ? tokenRadius + 0.1 + z * 0.1 : tokenRadius + 0.1;
  const shadowAlpha = z > 0 ? 0.5 : 0.7;
  const shadowBlurStrength = z > 0 ? 3 + z : 3;

  const drawFallback = useCallback(
    (g: PixiGraphics) => {
      g.clear();
      g.setFillStyle({ color: toPixi(colors.mapPieceFallback) });
      g.circle(0, -zOffsetPx, avatarRadius);
      g.fill();
    },
    [avatarRadius, zOffsetPx],
  );

  const maskRef = useRef<PixiGraphics | null>(null);
  const avatarGroupRef = useRef<Container | null>(null);
  const drawMask = useCallback(
    (g: PixiGraphics) => {
      maskRef.current = g;
      g.clear();
      g.setFillStyle({ color: toPixi(colors.maskShow) });
      g.circle(0, -zOffsetPx, avatarRadius);
      g.fill();
      if (avatarGroupRef.current) avatarGroupRef.current.mask = g;
    },
    [avatarRadius, zOffsetPx],
  );

  const insetShadowTexture = useMemo(() => getAvatarInsetShadowTexture(avatarRadius), [avatarRadius]);

  // O clique fica restrito à peça, mesmo com os anéis externos.
  const hitArea = useMemo(() => new Circle(0, -zOffsetPx, tokenRadius), [zOffsetPx, tokenRadius]);

  // Sem anéis, mudar o zoom não precisa invalidar o desenho da peça.
  const ringScale = isSelected || isInspected || isTarget || isActiveTurn ? vpScale : 0;
  const drawRings = useCallback(
    (g: PixiGraphics) => {
      g.clear();
      if (!ringScale) return;
      const rings = pieceRings(slotRadius, ringScale, {
        selected: isSelected, inspected: isInspected, target: isTarget, activeTurn: isActiveTurn,
      });
      for (const { kind, width, radius } of rings) {
        g.setStrokeStyle({ color: RING_COLORS[kind], width, alpha: kind === "inspected" ? 0.85 : 1 });
        g.circle(0, -zOffsetPx, radius);
        g.stroke();
      }
    },
    [isSelected, isInspected, isTarget, isActiveTurn, ringScale, slotRadius, zOffsetPx],
  );

  const drawDeadVeil = useCallback(
    (g: PixiGraphics) => {
      g.clear();
      g.setFillStyle({ color: toPixi(colors.shade), alpha: DEAD_VEIL_ALPHA });
      g.circle(0, -zOffsetPx, avatarRadius);
      g.fill();
    },
    [avatarRadius, zOffsetPx],
  );

  return (
    <pixiContainer
      label={`piece-${piece.id}`}
      x={center.x + stackDx}
      y={center.y + stackDy}
      eventMode={piecesInteractive ? "static" : "none"}
      hitArea={piecesInteractive ? hitArea : undefined}
      cursor={piecesInteractive ? "pointer" : "default"}
      onPointerDown={(e: FederatedPointerEvent) => onPointerDown(piece, e)}
    >
      {/* O borrão renderizado uma vez e reaproveitado (PieceShadow), não um filtro a cada quadro. */}
      <PieceShadow radius={shadowRadius} alpha={shadowAlpha} blur={shadowBlurStrength} y={-zOffsetPx + 2} />

      {frameTexture && (
        <pixiSprite
          texture={frameTexture}
          x={-tokenRadius}
          y={-zOffsetPx - tokenRadius}
          width={tokenRadius * 2}
          height={tokenRadius * 2}
        />
      )}

      {avatarTexture ? (
        <>
          <pixiGraphics draw={drawMask} />
          <pixiContainer
            ref={(c: Container | null) => {
              avatarGroupRef.current = c;
              if (c && maskRef.current) c.mask = maskRef.current;
            }}
            x={-avatarRadius}
            y={-zOffsetPx - avatarRadius}
          >
            <pixiSprite
              texture={avatarTexture}
              width={avatarRadius * 2}
              height={avatarRadius * 2}
            />
          </pixiContainer>
          {dimmed && <pixiGraphics draw={drawDeadVeil} />}
          <pixiSprite
            texture={insetShadowTexture}
            x={-avatarRadius}
            y={-zOffsetPx - avatarRadius}
            width={avatarRadius * 2}
            height={avatarRadius * 2}
          />
        </>
      ) : (
        <>
          <pixiGraphics draw={drawFallback} />
          {dimmed && <pixiGraphics draw={drawDeadVeil} />}
        </>
      )}

      <pixiGraphics draw={drawRings} />

      {showStackBadge && (
        <>
          <pixiGraphics draw={drawStackBadge} />
          <pixiText
            text={`×${stackCount}`}
            x={tokenRadius - tokenRadius * 0.32 * 0.3}
            y={-zOffsetPx + tokenRadius - tokenRadius * 0.32 * 0.3}
            anchor={0.5}
            style={{ fontSize: Math.max(10, tokenRadius * 0.34), fill: toPixi(colors.mapPieceLabel), fontWeight: "bold" }}
          />
        </>
      )}

      {z > 0 && (
        <pixiText
          text={`+${z}m`}
          x={tokenRadius + 2}
          y={-zOffsetPx - tokenRadius - 12}
          style={{ fontSize: 12, fill: toPixi(colors.mapPieceLabel), dropShadow: { color: toPixi(colors.shade), blur: 2, distance: 1 } }}
        />
      )}
    </pixiContainer>
  );
}
