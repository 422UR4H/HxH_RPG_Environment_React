// src/features/match/MatchCharactersSidebar.tsx
import { touchArea } from "../../styles/touchArea";
import { memo, useCallback, type ReactNode, type RefObject } from "react";
import styled from "styled-components";
import type { Enrollment, Participant } from "../../types/match";
import CharactersSidebar from "../../components/organisms/CharactersSidebar";
import CharacterSidebarItem from "../../components/molecules/CharacterSidebarItem";
import EnrollmentSidebarItem from "./EnrollmentSidebarItem";
import { toSidebarCharacter } from "./sidebarCharacter";
import DraggableCard from "./DraggableCard";
import type { CardDragPoint } from "./cardDragGesture";
import type { StatusEffect } from "./combat/combatMessages";
import { NO_STATUS_EFFECTS } from "./combat/combatReducer";
import StatusTagList from "./status/StatusTagList";
import { isDead } from "./status/statusCatalog";
import { alpha, colors } from "../../styles/tokens";

interface MatchCharactersSidebarProps {
  gameStarted: boolean;
  /** Só antes do jogo (lobby): as inscrições e as ações sobre elas. */
  enrollments?: Enrollment[];
  participants: Participant[];
  isMaster: boolean;
  actionLoading?: Record<string, boolean>;
  onAccept?: (enrollmentId: string) => void;
  onReject?: (enrollmentId: string) => void;
  onSelectCharacterSheet: (sheetUuid: string) => void;
  ownPlayerUuid?: string;
  /** Cards na largura toda do painel (a aba Personagens da mesa). */
  fluid?: boolean;
  /** Depois dos cards, dentro da lista (ex.: "Adicionar à partida" do mestre). */
  footer?: ReactNode;
  /** Fichas (uuid) de quem participa e não tem peça no tabuleiro: ganham o selo e podem ser arrastadas ao mapa (mestre). */
  offBoardIds?: Set<string>;
  /** O mestre começou a arrastar o card de um participante fora do mapa; `point` é onde está o ponteiro. */
  onCardDragStart?: (participant: Participant, point: CardDragPoint) => void;
  /** O elemento da lista, para saber se uma peça foi solta sobre ela. */
  containerRef?: RefObject<HTMLDivElement | null>;
  /** Realça a lista como alvo de soltura (peça sendo arrastada para fora do mapa). */
  isDropTarget?: boolean;
  /** Os status por ficha (uuid), como o servidor mandou a quem olha; o mapa do reducer, por referência. */
  statusEffects?: Record<string, StatusEffect[]>;
  /** Só o mestre (estável): tocar numa etiqueta abre a edição daquele efeito. */
  onEditStatus?: (characterId: string, effectId: string) => void;
  /** Só o mestre (estável): o "＋ status" do card abre o aplicar com ele marcado. */
  onApplyStatus?: (characterId: string) => void;
}

// Faixa presa embaixo do card: a borda esquerda é a do card (o item), então os dois leem como uma peça só.
const Strip = styled(StatusTagList)`
  background: ${colors.surfacePanel};
  padding: 7px 8px 8px;
  align-items: center;
`;

const AddStatus = styled.button`
  ${touchArea}
  padding: 3px 8px;
  border: 1px dashed ${alpha(colors.textPrimary, 0.5)};
  border-radius: 7px;
  background: none;
  color: ${alpha(colors.textPrimary, 0.87)};
  font: inherit;
  font-size: 12px;
  cursor: pointer;

  &:hover {
    border-color: ${colors.textPrimary};
    color: ${colors.textPrimary};
  }
`;

/**
 * A faixa do card no mestre: etiquetas tocáveis e "＋ status" no fim, mesmo sem status. `memo` com callbacks
 * por personagem estáveis: a lista re-renderiza os cards, mas a faixa de quem não mudou fica.
 */
const MasterStatusStrip = memo(function MasterStatusStrip({
  characterId, effects, onEditStatus, onApplyStatus,
}: {
  characterId: string;
  effects: readonly StatusEffect[];
  onEditStatus: (characterId: string, effectId: string) => void;
  onApplyStatus: (characterId: string) => void;
}) {
  const onSelect = useCallback((effectId: string) => onEditStatus(characterId, effectId), [characterId, onEditStatus]);
  return (
    <Strip
      effects={effects}
      isMaster
      onSelect={onSelect}
      after={
        <AddStatus
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onApplyStatus(characterId);
          }}
        >
          ＋ status
        </AddStatus>
      }
    />
  );
});

// Padrões estáveis: na mesa (jogo começado) nada disso é usado, e um `[]` novo a cada render derrubaria o memo.
const NO_ENROLLMENTS: Enrollment[] = [];
const NO_LOADING: Record<string, boolean> = {};
const noop = () => {};

export default memo(MatchCharactersSidebar);

/** `memo`: na mesa a lista fica montada com o Histórico fechado; abrir e fechar gavetas não a refaz. */
function MatchCharactersSidebar({
  gameStarted,
  enrollments = NO_ENROLLMENTS,
  participants,
  isMaster,
  actionLoading = NO_LOADING,
  onAccept = noop,
  onReject = noop,
  onSelectCharacterSheet,
  ownPlayerUuid,
  fluid,
  footer,
  offBoardIds,
  onCardDragStart,
  containerRef,
  isDropTarget,
  statusEffects,
  onEditStatus,
  onApplyStatus,
}: MatchCharactersSidebarProps) {
  if (!gameStarted) {
    return (
      <CharactersSidebar
        fluid={fluid}
        footer={footer}
        containerRef={containerRef}
        isDropTarget={isDropTarget}
        items={enrollments}
        renderItem={(enrollment) => (
          <EnrollmentSidebarItem
            key={enrollment.uuid}
            enrollment={enrollment}
            isMaster={isMaster}
            isLoading={!!actionLoading[enrollment.uuid]}
            onAccept={onAccept}
            onReject={onReject}
            onClick={() => onSelectCharacterSheet(enrollment.characterSheet.uuid)}
          />
        )}
      />
    );
  }

  return (
    <CharactersSidebar
      fluid={fluid}
      footer={footer}
      containerRef={containerRef}
      isDropTarget={isDropTarget}
      items={participants}
      renderItem={(participant) => {
        const offBoard =
          isMaster && !participant.leftAt && !!offBoardIds?.has(participant.characterSheet.uuid);
        const list = statusEffects?.[participant.characterSheet.uuid] ?? NO_STATUS_EFFECTS;
        return (
          <DraggableCard
            key={participant.uuid}
            draggable={offBoard && !!onCardDragStart}
            onDragStart={(point) => onCardDragStart?.(participant, point)}
          >
            <CharacterSidebarItem
              character={toSidebarCharacter(participant.characterSheet)}
              isMaster={isMaster}
              isOwn={!!ownPlayerUuid && participant.characterSheet.playerUuid === ownPlayerUuid}
              hasLeft={!!participant.leftAt}
              offBoard={offBoard}
              dead={isDead(list)}
              footer={
                isMaster && onEditStatus && onApplyStatus ? (
                  <MasterStatusStrip
                    characterId={participant.characterSheet.uuid}
                    effects={list}
                    onEditStatus={onEditStatus}
                    onApplyStatus={onApplyStatus}
                  />
                ) : list.length > 0 ? <Strip effects={list} isMaster={isMaster} /> : undefined
              }
              onClick={() => onSelectCharacterSheet(participant.characterSheet.uuid)}
            />
          </DraggableCard>
        );
      }}
    />
  );
}
