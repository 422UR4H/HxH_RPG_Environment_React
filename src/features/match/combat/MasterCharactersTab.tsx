import { useMemo, type RefObject } from "react";
import type { CharacterPrivateSummary } from "../../../types/characterSheet";
import type { Participant } from "../../../types/match";
import type { CardDragPoint } from "../cardDragGesture";
import type { StatusEffect } from "./combatMessages";
import MatchCharactersSidebar from "../MatchCharactersSidebar";
import { AddNpcPicker } from "./MasterControls";

/**
 * A aba Personagens do mestre: os participantes (o card de quem está fora do mapa arrasta até ele) e,
 * no fim, "Adicionar à partida". O rodapé é memorizado: com as mesmas props a lista (memo) não
 * re-renderiza — abrir e fechar o Histórico ou a ficha não a toca. Os handlers têm de ser estáveis.
 */
export default function MasterCharactersTab({
  participants,
  offBoardIds,
  onCardDragStart,
  listRef,
  isDropTarget,
  onSelectCharacterSheet,
  candidates,
  onCandidateDragStart,
  compact,
  mapOnScreen,
  statusEffects,
  onEditStatus,
  onApplyStatus,
}: {
  participants: Participant[];
  offBoardIds: Set<string>;
  onCardDragStart: (participant: Participant, point: CardDragPoint) => void;
  /** O elemento da lista: as solturas dos arrastes da página o testam. */
  listRef: RefObject<HTMLDivElement | null>;
  isDropTarget: boolean;
  onSelectCharacterSheet: (sheetUuid: string) => void;
  candidates: Array<{ id: string; sheet: CharacterPrivateSummary }>;
  onCandidateDragStart: (id: string, point: CardDragPoint) => void;
  /** O Histórico encaixado a 200: textos curtos. */
  compact: boolean;
  mapOnScreen: boolean;
  statusEffects: Record<string, StatusEffect[]>;
  /** Estáveis: tocar numa etiqueta (editar) e o "＋ status" do card (aplicar). */
  onEditStatus: (characterId: string, effectId: string) => void;
  onApplyStatus: (characterId: string) => void;
}) {
  const footer = useMemo(
    () => (
      <AddNpcPicker candidates={candidates} onDragStart={onCandidateDragStart} compact={compact} mapOnScreen={mapOnScreen} />
    ),
    [candidates, onCandidateDragStart, compact, mapOnScreen],
  );
  return (
    <MatchCharactersSidebar
      fluid
      footer={footer}
      gameStarted
      participants={participants}
      offBoardIds={offBoardIds}
      onCardDragStart={onCardDragStart}
      containerRef={listRef}
      isDropTarget={isDropTarget}
      isMaster
      statusEffects={statusEffects}
      onEditStatus={onEditStatus}
      onApplyStatus={onApplyStatus}
      onSelectCharacterSheet={onSelectCharacterSheet}
    />
  );
}
