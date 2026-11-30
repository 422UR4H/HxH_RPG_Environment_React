import styled, { css } from "styled-components";
import { colors } from "../../../styles/tokens";

export const Root = styled.div`
  position: relative;
  padding: 12px 12px 0;
  color: ${colors.textPrimary};
`;

// A linha do nick: o topo do cartão (y = 0) é a referência de toda a geometria do medalhão.
export const NickRow = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  min-height: 22px;
`;

export const Nick = styled.span`
  max-width: calc(50% - 58px);
  font-size: 15px;
  font-weight: 700;
  /* Até 2 linhas: o nome de uma parede não cabe ao lado do círculo no celular. */
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  line-height: 1.15;
  overflow-wrap: anywhere;
`;

const tagTone = (tone: "self" | "target") =>
  tone === "self"
    ? css`
        background: ${colors.mapSelectionRing};
        color: ${colors.textOnLight};
      `
    : css`
        background: ${colors.mapTargetRing};
        color: ${colors.textPrimary};
      `;

const tagBase = css<{ $tone: "self" | "target" }>`
  position: relative;
  border: none;
  border-radius: 9px;
  padding: 2px 9px;
  font: inherit;
  font-size: 11px;
  font-weight: 700;
  ${({ $tone }) => tagTone($tone)}
`;

export const TagLabel = styled.span<{ $tone: "self" | "target" }>`
  ${tagBase}
`;

export const TagButton = styled.button<{ $tone: "self" | "target"; $pressed: boolean }>`
  ${tagBase}
  cursor: pointer;
  ${({ $pressed }) =>
    !$pressed &&
    css`
      background: transparent;
      color: ${colors.mapSelectionRing};
      box-shadow: inset 0 0 0 1px ${colors.mapSelectionRing};
    `}

  /* Área de toque de 32 px sem aumentar a linha. */
  &::after {
    content: "";
    position: absolute;
    inset: -6px -4px;
  }
`;

// O palco das barras e do círculo: sai para cima da linha do nick. Os filhos tocáveis religam.
export const Medal = styled.div`
  position: absolute;
  top: -58px;
  left: 50%;
  width: 300px;
  height: 104px;
  transform: translateX(-50%);
  container-type: inline-size;
  pointer-events: none;
`;

export const Circle = styled.div`
  position: absolute;
  top: 0;
  left: 50%;
  width: 104px;
  height: 104px;
  transform: translateX(-50%);
  z-index: 2;
`;

// As barras passam por trás do círculo.
export const HpSlot = styled.div`
  position: absolute;
  z-index: 1;
  top: 34px;
  width: 118px;
  right: calc(50% + 26px);
`;

export const SpSlot = styled.div`
  position: absolute;
  z-index: 1;
  top: 34px;
  width: 118px;
  left: calc(50% + 26px);
`;

// A fila de alvos: a base fica 28 px acima da linha com barras, 6 px sem elas.
export const QueueSide = styled.div<{ $side: "left" | "right"; $withBars: boolean }>`
  position: absolute;
  top: ${({ $withBars }) => ($withBars ? -28 : -6)}px;
  transform: translateY(-100%);
  ${({ $side }) =>
    $side === "left"
      ? css`
          left: 12px;
          right: calc(50% + 58px);
          justify-content: flex-end;
          /* flex-end corta o início de uma lista que rola; a margem automática não. */
          & > :first-child {
            margin-left: auto;
          }
        `
      : css`
          left: calc(50% + 58px);
          right: 12px;
        `}
  display: flex;
  gap: 6px;
  overflow-x: auto;
  scrollbar-width: none;
  /* A faixa fica sobre o mapa e não engole o toque dele; a rolagem começa nos avatares. */
  pointer-events: none;
  &::-webkit-scrollbar {
    display: none;
  }
`;

export const QueueButton = styled.button`
  flex: 0 0 36px;
  width: 36px;
  height: 36px;
  padding: 0;
  border: none;
  background: none;
  cursor: pointer;
  pointer-events: auto;
`;

/** O invólucro da cabeça no painel do mestre (sem cartão): reserva a folga em que o círculo sobe. */
export const MasterHead = styled.div`
  padding-top: 66px;
`;
