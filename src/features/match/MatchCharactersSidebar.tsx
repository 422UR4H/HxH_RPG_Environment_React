// src/features/match/MatchCharactersSidebar.tsx
import { memo, type ReactNode, type RefObject } from "react";
import type { Enrollment, Participant } from "../../types/match";
import CharactersSidebar from "../../components/organisms/CharactersSidebar";
import CharacterSidebarItem from "../../components/molecules/CharacterSidebarItem";
import EnrollmentSidebarItem from "./EnrollmentSidebarItem";
import { toSidebarCharacter } from "./sidebarCharacter";
import DraggableCard from "./DraggableCard";
import type { CardDragPoint } from "./cardDragGesture";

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
}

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
              onClick={() => onSelectCharacterSheet(participant.characterSheet.uuid)}
            />
          </DraggableCard>
        );
      }}
    />
  );
}
