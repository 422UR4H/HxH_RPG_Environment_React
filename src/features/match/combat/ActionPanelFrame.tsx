import type { ReactNode } from "react";
import styled from "styled-components";
import BlockableButton from "../../../components/molecules/BlockableButton";
import { media } from "../../../styles/breakpoints";
import { colors } from "../../../styles/tokens";

/**
 * O painel de ação do jogador: cabeça | miolo | pé. No cartão (empilhado) só o miolo rola, e a
 * cabeça vaza por cima. Com colunas quem rola é a zona, e o pé fica preso embaixo da coluna.
 */
export default function ActionPanelFrame({
  head,
  foot,
  children,
}: {
  head: ReactNode;
  foot?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Frame>
      <Head>{head}</Head>
      <Scroll>{children}</Scroll>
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

  /* Sem cartão não há o que vazar: o círculo inteiro fica dentro do painel. */
  ${media.side} {
    padding-top: 66px;
  }
`;

const Scroll = styled.div`
  flex: 1 1 auto;
  min-height: 0;
  overflow-x: hidden;
  overflow-y: auto;
  overscroll-behavior: contain;
  /* A barra levantada cobre os últimos 10 px do cartão; o botão redondo, 24. */
  padding-bottom: 30px;

  ${media.side} {
    flex: 0 0 auto;
    overflow: visible;
    padding-bottom: 0;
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
