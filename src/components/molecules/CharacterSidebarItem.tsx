import type { ReactNode } from "react";
import styled from "styled-components";
import type { CharacterBaseSummary, StatusBar } from "../../types/characterSheet";
import { createEmptyCharacterSheet } from "../../features/sheet/factories/characterSheet.factory";
import CharacterSheetHeader from "./CharacterSheetHeader";
import Badge from "../ions/Badge";
import { colors } from "../../styles/tokens";

interface CharacterSidebarItemProps {
  character: CharacterBaseSummary & {
    isPending?: boolean;
    fullName?: string;
    characterClass?: string;
    level?: number;
    currExp?: number;
    nextLvlBaseExp?: number;
    health?: StatusBar;
    stamina?: StatusBar;
  };
  isMaster: boolean;
  isOwn?: boolean;
  hasLeft?: boolean;
  /** Participante sem peça no tabuleiro (visão do mestre). */
  offBoard?: boolean;
  isOnline?: boolean;
  /** Quando definido, vence o `deadAt` da ficha (a mesa decide pelo status recebido). */
  dead?: boolean;
  /** Preso embaixo do card, dentro do mesmo item (a faixa de status da mesa). */
  footer?: ReactNode;
  onClick: () => void;
}

export default function CharacterSidebarItem({
  character,
  isMaster,
  isOwn,
  hasLeft,
  offBoard,
  isOnline,
  dead,
  footer,
  onClick,
}: CharacterSidebarItemProps) {
  const isDead = dead ?? !!character.deadAt;
  const isPending = !!character.isPending;
  const isNpc = !character.playerUuid;

  const charSheet = createEmptyCharacterSheet();
  charSheet.characterClass = character.characterClass ?? "";
  charSheet.profile = {
    ...charSheet.profile,
    nickname: character.nickName,
    fullname: character.fullName ?? "",
    coverUrl: character.coverUrl,
    avatarUrl: character.avatarUrl,
  };
  if (character.health && character.stamina) {
    charSheet.status = {
      health: character.health,
      stamina: character.stamina,
    };
  }
  if (character.currExp !== undefined && character.nextLvlBaseExp !== undefined) {
    charSheet.characterExp = {
      ...charSheet.characterExp,
      level: character.level ?? charSheet.characterExp.level,
      currExp: character.currExp,
      nextLvlBaseExp: character.nextLvlBaseExp,
    };
  }

  const isClickable = isMaster || !!isOwn;

  return (
    <ItemContainer
      data-testid={`character-row-${character.uuid}`}
      $isDead={isDead}
      $isPending={isPending}
      $isNpc={isNpc}
      $isOnline={isOnline}
      $clickable={isClickable}
      onClick={isClickable ? onClick : undefined}
    >
      <CharacterSheetHeader
        mode="card"
        data={{ charSheet }}
        showStatus={!!character.health}
      />
      {isPending && <OverlayBadge tone="pending" size="sm" uppercase={false}>Pendente</OverlayBadge>}
      {isNpc && <OverlayBadge tone="ongoing" size="sm" uppercase={false}>NPC</OverlayBadge>}
      {isDead && <OverlayBadge tone="danger" size="sm" uppercase={false}>Morto</OverlayBadge>}
      {hasLeft && <OverlayBadge tone="muted" size="sm" uppercase={false}>Saiu</OverlayBadge>}
      {offBoard && <OffBoardBadge tone="scheduled" size="sm" uppercase={false}>Fora do mapa</OffBoardBadge>}
      {isOnline === true && <OverlayBadge tone="ongoing" size="sm" uppercase={false}>CONECTADO</OverlayBadge>}
      {isOnline === false && <OverlayBadge tone="muted" size="sm" uppercase={false}>AGUARDANDO</OverlayBadge>}
      {footer}
    </ItemContainer>
  );
}

const borderColor = ({
  $isDead,
  $isPending,
  $isOnline,
  $isNpc,
}: {
  $isDead?: boolean;
  $isPending?: boolean;
  $isOnline?: boolean;
  $isNpc?: boolean;
}): string => {
  if ($isDead) return colors.feedbackDanger;
  if ($isPending) return colors.statusPending;
  if ($isOnline === false) return colors.statusLeft;
  if ($isOnline === true) return colors.statusOngoing;
  if ($isNpc) return colors.statusOngoing;
  return colors.actionAccent;
};

const ItemContainer = styled.div<{
  $isDead?: boolean;
  $isPending?: boolean;
  $isNpc?: boolean;
  $isOnline?: boolean;
  $clickable?: boolean;
}>`
  position: relative;
  overflow: hidden;
  /* Os selos leem a largura do card (o cabeçalho tem o próprio container, não muda). */
  container-type: inline-size;
  border-radius: 0px 16px 0 0;
  opacity: ${({ $isDead }) => ($isDead ? 0.7 : 1)};
  cursor: ${({ $clickable }) => ($clickable ? "pointer" : "default")};
  border-left: 4px solid
    ${({ $isDead, $isPending, $isOnline, $isNpc }) =>
      borderColor({ $isDead, $isPending, $isOnline, $isNpc })};

  &:hover {
    filter: ${({ $clickable }) => ($clickable ? "brightness(1.05)" : "none")};
  }
`;

// Selo sobre a capa do card: posição aqui, aparência no ion.
const OverlayBadge = styled(Badge)`
  position: absolute;
  top: 10px;
  right: 10px;
  z-index: 10;
`;

// Segunda linha de selos: abaixo do "Saiu"/"NPC"/"Morto", que ocupam o canto de cima.
const OffBoardBadge = styled(OverlayBadge)`
  top: 34px;

  /* Card estreito (o Histórico de 200 px da mesa): o nome sobe com a escala do cabeçalho e a
     segunda linha cairia em cima dele. O selo vai para o canto de cima à esquerda, sobre a capa. */
  @container (max-width: 239px) {
    top: 10px;
    right: auto;
    left: 10px;
  }
`;
