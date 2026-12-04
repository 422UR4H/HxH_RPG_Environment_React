// src/features/match/DraggableCard.tsx
import type { ReactNode } from "react";
import styled from "styled-components";
import { useCardDragGesture } from "./useCardDragGesture";
import type { CardDragPoint } from "./cardDragGesture";

/**
 * Embrulha um card da aba Personagens com o gesto de arrastar (card → mapa/lista). Um hook por
 * card: o wrapper existe só para o gesto, sem mexer no layout da lista. Sem `draggable`, o card
 * segue um clique comum.
 */
export default function DraggableCard({
  draggable,
  onDragStart,
  children,
}: {
  draggable: boolean;
  onDragStart?: (point: CardDragPoint) => void;
  children: ReactNode;
}) {
  const gesture = useCardDragGesture({
    enabled: draggable,
    onDragStart: (point) => onDragStart?.(point),
  });
  return (
    <CardWrapper $draggable={draggable} {...gesture}>
      {children}
    </CardWrapper>
  );
}

const CardWrapper = styled.div<{ $draggable: boolean }>`
  ${({ $draggable }) =>
    $draggable &&
    `
    -webkit-touch-callout: none;
    user-select: none;
    -webkit-user-select: none;
    touch-action: pan-y;
  `}
`;
