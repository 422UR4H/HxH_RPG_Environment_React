import styled from "styled-components";
import { colors } from "../../../styles/tokens";

// Os blocos de escolha dos painéis da partida (Agir por, Arrumar, Ação do Mestre).
export const Picker = styled.section`
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 12px 12px 0;

  /* Último bloco do painel: o mesmo 12px que os blocos usam em cima, para as pílulas não
     encostarem na barra de abas de baixo (celular) nem no fim do painel. Com outro bloco
     depois, é o padding de cima dele que separa — sem dobrar. */
  &:last-child {
    padding-bottom: 12px;
  }
`;

export const PickerList = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
`;

export const Pill = styled.button`
  font-size: 13px;
  padding: 5px 12px;
  border-radius: 999px;
  border: 1px solid ${colors.borderInput};
  background: ${colors.surfaceInput};
  color: ${colors.textMuted};
  cursor: pointer;

  &[aria-pressed="true"] {
    border-color: ${colors.mapSelectionRing};
    color: ${colors.textPrimary};
    font-weight: 600;
  }
`;
