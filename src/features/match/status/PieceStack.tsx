import type { ReactNode } from "react";
import styled from "styled-components";

/**
 * A pilha da peça, de baixo para cima: faixa (com a caixa aberta por cima) → barras → balão.
 * Andar vazio não existe. Só a faixa e a caixa pegam o toque; o resto deixa passar ao mapa.
 */
export function PieceStack({ strip, box, bars, balloon, anchorKey }: {
  strip?: ReactNode; box?: ReactNode; bars?: ReactNode; balloon?: ReactNode;
  /** Marca o embrulho da faixa: o toque dentro dele não fecha a caixa (`useStatusBoxOpen`). */
  anchorKey?: string;
}) {
  return (
    <Stack>
      {(strip || box) && (
        // O mapa ouve pointerdown na janela: sem isto, tocar na faixa selecionaria a peça de baixo.
        <StripWrap data-status-anchor={anchorKey} onPointerDown={(e) => e.stopPropagation()}>
          {strip}
          {box}
        </StripWrap>
      )}
      {bars}
      {balloon}
    </Stack>
  );
}

const Stack = styled.div`
  display: flex;
  flex-direction: column-reverse;
  align-items: center;
  gap: 4px;
  pointer-events: none;
`;

const StripWrap = styled.div`
  position: relative;
  pointer-events: auto;
`;
