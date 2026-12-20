import type { CameraRole } from "./stage/cameraLimits";
import { memo } from "react";
import TacticalMapStage from "./TacticalMapStage";
import type { TacticalMap, WallSegment, FogState, SlotCoord, PieceIdentity } from "../../types/tacticalMap";
import type { SlotTriple } from "./utils/coords";
import type { IntentPreview } from "./utils/intentGeometry";
import type { ViewportTransform } from "./utils/screenAnchor";

type Props = {
  cameraRole: CameraRole;
  map: TacticalMap;
  width: number;
  height: number;
  npcMap?: ReadonlyMap<string, PieceIdentity>;
  onWallClick?: (wall: WallSegment) => void;
  onWallLongPress?: (wall: WallSegment) => void;
  isWallTappable?: (wall: WallSegment) => boolean;
  // Sem fog, nada se esconde: quem não deve ter névoa (o mestre sem peça selecionada) não passa.
  fog?: FogState;
  // Combat interaction (game pages only). Left undefined by any other caller —
  // piecesInteractive defaults to falsy in TacticalMapStage, so pieces stay inert.
  piecesInteractive?: boolean;
  draggablePieceIds?: Set<string>;
  onPieceSelect?: (pieceId: string) => void;
  onPieceLongPress?: (pieceId: string) => void;
  selectedPieceId?: string | null;
  inspectedPieceId?: string | null;
  targetPieceIds?: Set<string>;
  dimmedCharacterIds?: ReadonlySet<string>;
  activePieceId?: string | null;
  // See stageProps.ts — game-only, explicit opt-in.
  suppressPanOnPiecePress?: boolean;
  intentPreview?: IntentPreview;
  intentGhosts?: Array<{ from?: SlotTriple; to: SlotTriple }>;
  highlightHoverSlot?: boolean;
  fitRequest?: number;
  // See stageProps.ts — player framing on their own pieces.
  fitFocusSlots?: SlotCoord[];
  // See stageProps.ts — px of the canvas covered at the bottom (the player's panel card).
  fitInsetBottom?: number;
  onEmptySlotClick?: (slot: SlotCoord, clientX: number, clientY: number) => void;
  // Arrumar do mestre (F12): o mesmo arrastar e pôr do placer do lobby, só repassados.
  onPieceMove?: (pieceId: string, slot: SlotCoord) => void;
  placingNpcId?: string | null;
  onNpcPlaced?: (slot: SlotCoord) => void;
  // Soltou fora do canvas (ou cancelou) com `placingNpcId` armado: quem arma desarma.
  onNpcPlacementCancel?: () => void;
  // Peça arrastada para fora do canvas (o Arrumar do mestre a tira do mapa pela lista de Personagens).
  onPieceDragToRoster?: (pieceId: string) => void;
  onPieceDragStart?: (pieceId: string, npc: PieceIdentity | undefined, point: { x: number; y: number }) => void;
  onPieceDragEnd?: () => void;
  // See stageProps.ts — the HTML layer anchors reaction buttons and balloons on the pieces.
  onViewportTransform?: (t: ViewportTransform) => void;
};

// `memo`: o palco Pixi é caro e as páginas da mesa re-renderizam por tudo (abrir a ficha, o
// Histórico, cada fase das animações). Quem usa passa props estáveis — `map` memorizado,
// handlers de identidade fixa (`useLatestCallback`), `Set`s memorizados —, senão o memo não vale.
export default memo(function TacticalMapViewer({
  cameraRole, map, width, height, npcMap, onWallClick, onWallLongPress, isWallTappable, fog,
  piecesInteractive, draggablePieceIds, onPieceSelect, onPieceLongPress,
  selectedPieceId, inspectedPieceId, targetPieceIds, dimmedCharacterIds, activePieceId, onEmptySlotClick,
  suppressPanOnPiecePress, intentPreview, intentGhosts, highlightHoverSlot, fitRequest, fitFocusSlots, fitInsetBottom,
  onPieceMove, placingNpcId, onNpcPlaced, onNpcPlacementCancel, onPieceDragToRoster, onPieceDragStart, onPieceDragEnd,
  onViewportTransform,
}: Props) {
  return (
    <TacticalMapStage
      cameraRole={cameraRole}
      map={map}
      width={width}
      height={height}
      npcMap={npcMap}
      walls={map.walls}
      onWallClick={onWallClick}
      onWallLongPress={onWallLongPress}
      isWallTappable={isWallTappable}
      fog={fog}
      fogDisabled={!fog}
      piecesInteractive={piecesInteractive}
      draggablePieceIds={draggablePieceIds}
      onPieceSelect={onPieceSelect}
      onPieceLongPress={onPieceLongPress}
      selectedPieceId={selectedPieceId}
      inspectedPieceId={inspectedPieceId}
      targetPieceIds={targetPieceIds}
      dimmedCharacterIds={dimmedCharacterIds}
      activePieceId={activePieceId}
      intentPreview={intentPreview}
      intentGhosts={intentGhosts}
      highlightHoverSlot={highlightHoverSlot}
      fitRequest={fitRequest}
      fitFocusSlots={fitFocusSlots}
      fitInsetBottom={fitInsetBottom}
      onEmptySlotClick={onEmptySlotClick}
      suppressPanOnPiecePress={suppressPanOnPiecePress}
      onPieceMove={onPieceMove}
      placingNpcId={placingNpcId}
      onNpcPlaced={onNpcPlaced}
      onNpcPlacementCancel={onNpcPlacementCancel}
      onPieceDragToRoster={onPieceDragToRoster}
      onPieceDragStart={onPieceDragStart}
      onPieceDragEnd={onPieceDragEnd}
      onViewportTransform={onViewportTransform}
    />
  );
});
