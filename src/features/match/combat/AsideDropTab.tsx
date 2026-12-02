import styled, { keyframes } from "styled-components";
import { colors } from "../../../styles/tokens";

/** Atributo que o ouvinte do arraste procura: soltar sobre ela é soltar na lista de Personagens. */
export const ASIDE_DROP_TAB_ATTR = "data-aside-drop-tab";

/**
 * A aba estreita na borda direita do palco que aparece durante os arrastes do mestre quando a lista
 * de Personagens não está na tela. Só é alvo de soltura: quem decide o que a soltura faz é a página.
 * Altura de toque >= 48; o desenho fica por cima do mapa sem empurrá-lo.
 */
export default function AsideDropTab() {
  return (
    <Tab type="button" tabIndex={-1} aria-label="Soltar em Personagens" {...{ [ASIDE_DROP_TAB_ATTR]: "" }}>
      <Icon aria-hidden>👥</Icon>
    </Tab>
  );
}

const slideIn = keyframes`
  from { transform: translate(100%, -50%); }
  to   { transform: translate(0, -50%); }
`;

const Tab = styled.button`
  position: absolute;
  z-index: 20;
  right: 0;
  top: 50%;
  transform: translateY(-50%);
  width: 40px;
  height: 96px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  cursor: copy;
  color: ${colors.textPrimary};
  background: ${colors.surfaceSidebar};
  border: 1px solid ${colors.surfaceInput};
  border-right: none;
  border-radius: 12px 0 0 12px;
  box-shadow: -4px 0 12px ${colors.shadowStrong};
  animation: ${slideIn} 160ms ease-out;


  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const Icon = styled.span`
  font-size: 22px;
  line-height: 1;
`;
