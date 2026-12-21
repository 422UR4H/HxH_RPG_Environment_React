import type { ReactNode } from "react";
import styled from "styled-components";
import { vitalBarsLayout } from "./vitalBarsLayout";

/**
 * A pilha da peça, de baixo para cima: faixa (com a caixa aberta por cima) → barras → balão.
 * A faixa e as barras compartilham a âncora. Só o balão pode subir para fugir dos vizinhos.
 */
export function PieceStack({ strip, box, bars, balloon, anchorKey, radius }: {
  strip?: ReactNode; box?: ReactNode; bars?: ReactNode; balloon?: ReactNode;
  radius?: number;
  /** Marca o embrulho da faixa: o toque dentro dele não fecha a caixa (`useStatusBoxOpen`). */
  anchorKey?: string;
}) {
  return (
    <Stack>
      {(strip || box || bars) && (
        // O mapa ouve pointerdown na janela: sem isto, tocar na faixa selecionaria a peça de baixo.
        <Anchor data-status-anchor={anchorKey} onPointerDown={(e) => e.stopPropagation()}
          style={{ gap: vitalBarsLayout(radius ?? 0).gap }}>
          {strip ? <StripWrap>{strip}{box}</StripWrap> : box}
          {bars}
        </Anchor>
      )}
      {balloon && <Balloon data-stack-balloon>{balloon}</Balloon>}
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

const Anchor = styled.div`
  position: relative;
  display: flex;
  flex-direction: column-reverse;
  align-items: center;
  padding-bottom: 2px;
`;

const Balloon = styled.div`
  display: flex;
  transform: translate(var(--balloon-x, 0px), var(--balloon-y, 0px));
`;

const StripWrap = styled.div`
  position: relative;
  pointer-events: auto;
`;
