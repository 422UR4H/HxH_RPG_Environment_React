import type { ReactNode } from "react";
import styled from "styled-components";
import BlockableButton from "../../../components/molecules/BlockableButton";
import { media } from "../../../styles/breakpoints";
import { colors } from "../../../styles/tokens";
import { NOTCH_RADIUS } from "./railNotch";

/** Quanto do fim do miolo fica atrás da navegação: a barra levantada cobre 10 px; o botão redondo, 24. */
const NOTCH_CLEARANCE = 30;

/**
 * O painel de ação: cabeça | miolo | pé. No empilhado a cabeça vaza por cima do painel; no mestre só o
 * miolo rola, no cartão do jogador nada rola por dentro: o cartão se move inteiro. Com colunas quem rola
 * é a zona, e o pé fica preso embaixo da coluna.
 */
export default function ActionPanelFrame({
  head,
  foot,
  below,
  notched = false,
  children,
}: {
  head: ReactNode;
  foot?: ReactNode;
  /** Depois do miolo, fora da altura em que o cartão abre (`data-panel-below`): só se vê arrastando. */
  below?: ReactNode;
  /** O cartão do jogador: o fim do miolo fica atrás da navegação recortada. */
  notched?: boolean;
  children: ReactNode;
}) {
  return (
    <Frame>
      {head && <Head>{head}</Head>}
      <Scroll data-testid="action-panel-scroll" $notched={notched}>
        {children}
        {below && (
          <BelowGap $notched={notched}>
            <Below data-panel-below="" $notched={notched}>
              {below}
            </Below>
          </BelowGap>
        )}
      </Scroll>
      {foot && <Foot>{foot}</Foot>}
    </Frame>
  );
}

const Frame = styled.div`
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-height: 0;

  ${media.side} {
    min-height: 100%;
  }
`;

const Head = styled.div`
  flex: 0 0 auto;
`;

const Scroll = styled.div<{ $notched: boolean }>`
  flex: 1 1 auto;
  min-height: 0;
  overflow: ${({ $notched }) => ($notched ? "visible" : "hidden auto")};
  overscroll-behavior: contain;
  padding-bottom: ${({ $notched }) => ($notched ? NOTCH_CLEARANCE : 0)}px;

  ${media.side} {
    flex: 0 0 auto;
    overflow: visible;
    padding-bottom: 0;
  }
`;

/* Padding, e não margem, que a do último elemento do miolo engoliria. */
const BelowGap = styled.div<{ $notched: boolean }>`
  padding-top: ${({ $notched }) => ($notched ? NOTCH_CLEARANCE : 0)}px;

  &:has(> :empty) {
    padding-top: 0;
  }

  ${media.side} {
    padding-top: 0;
  }
`;

/* A dobra é a borda de cima; o vazio antes do conteúdo vai até o fundo do recorte da navegação, que mostra o cartão. */
const Below = styled.div<{ $notched: boolean }>`
  padding-top: ${({ $notched }) => ($notched ? NOTCH_RADIUS : 0)}px;

  &:empty {
    padding-top: 0;
  }

  ${media.side} {
    padding-top: 0;
  }
`;

const Foot = styled.div`
  position: sticky;
  bottom: 0;
  z-index: 1;
  flex: 0 0 auto;
  margin-top: auto;
  padding: 10px 12px;
  background: ${colors.surfaceSidebar};
`;

/** O "Enviar ação" do pé da coluna (com colunas laterais não há botão redondo). */
export const FootSendButton = styled(BlockableButton)`
  width: 100%;
  min-height: 48px;
  font-size: 16px;
  font-weight: 700;
  border: none;
  border-radius: 8px;
  cursor: pointer;
  background: ${colors.brandAccent};
  color: ${colors.textPrimary};

  &:disabled,
  &[aria-disabled="true"] {
    background: ${colors.surfaceDisabled};
    color: ${colors.textDisabledOnDark};
    cursor: not-allowed;
  }
`;
