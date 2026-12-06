import styled, { css } from "styled-components";
import { CIRCLE_RISE, headCircleCss } from "../../../components/templates/matchHeadGeometry";
import { media } from "../../../styles/breakpoints";
import { colors } from "../../../styles/tokens";

/** Recuo lateral do conteúdo e das barras. */
const SIDE = 12;

/** Só no cartão que se arrasta o círculo e as barras são do painel; fora dele o toque passa para o mapa. */
const headEvents = "var(--head-events, none)";

// O contêiner mede o painel; o tamanho do círculo e o do número das barras saem da largura dele.
export const Root = styled.div`
  container-type: inline-size;
  color: ${colors.textPrimary};
  --head-circle: ${headCircleCss};
  --progress-font-size: clamp(13px, 3.8cqi, 20px);
`;

// A folga em que o círculo sobe, para ele caber dentro do painel: só com colunas laterais (no
// empilhado o círculo vaza por cima). A pilha de alvos e barras (`Medal`, a 3 px da linha do painel) também
// tem de caber sob o header: a folga é a maior das duas, e só cresce quando a pilha passa do círculo.
// `--medal-height` é escrito pelo `ActionHead` (a altura medida do `Medal`; 0 sem medida).
export const HeadRoom = styled.div`
  display: none;
  height: calc(var(--head-circle) * ${CIRCLE_RISE} + 8px);

  ${media.side} {
    display: block;
    height: max(calc(var(--head-circle) * ${CIRCLE_RISE} + 8px), calc(var(--medal-height, 0px) + 3px + 8px));
  }
`;

// O topo do `Body` é a linha do painel, a referência (y = 0) de toda a geometria.
export const Body = styled.div`
  position: relative;
  padding: ${SIDE}px ${SIDE}px 0;
`;

// Com os 12 de recuo de cada lado, o que vem depois da cabeça começa onde o círculo acaba.
export const NickRow = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  min-height: calc(var(--head-circle) * ${1 - CIRCLE_RISE} - 24px);
`;

export const Nick = styled.span`
  max-width: calc(50% - var(--head-circle) / 2 - 6px);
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
  border-radius: 12px;
  padding: 3px 11px;
  font: inherit;
  font-size: 14px;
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

// As barras e, acima delas, a fila de alvos, por cima da linha do painel (a base a 3 px dela): de 12 px
// da lateral até 26 px do centro, por trás do círculo. Os filhos tocáveis religam o toque.
export const Medal = styled.div`
  position: absolute;
  left: ${SIDE}px;
  right: ${SIDE}px;
  bottom: calc(100% + 3px);
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  column-gap: 52px;
  row-gap: 6px;
  pointer-events: none;
`;

export const Circle = styled.div`
  position: absolute;
  top: calc(var(--head-circle) * -${CIRCLE_RISE});
  left: 50%;
  width: var(--head-circle);
  height: var(--head-circle);
  /* --head-tuck: no cartão erguido até o header, o círculo acaba de passar para trás dele. */
  transform: translate(-50%, calc(var(--head-tuck, 0px) * -1));
  z-index: 2;
  border-radius: 50%;
  pointer-events: ${headEvents};
`;

export const HpSlot = styled.div`
  grid-area: 2 / 1;
  pointer-events: ${headEvents};
`;

export const SpSlot = styled.div`
  grid-area: 2 / 2;
  pointer-events: ${headEvents};
`;

/** Só agrupa: as duas metades da fila são itens da grade do `Medal`. */
export const Queue = styled.div`
  display: contents;
`;

export const QueueSide = styled.div<{ $side: "left" | "right" }>`
  ${({ $side }) =>
    $side === "left"
      ? css`
          grid-area: 1 / 1;
          margin-right: calc(var(--head-circle) / 2 - 20px);
          /* justify-content: flex-end cortaria o início de uma lista que rola (o excesso vai
             para a esquerda, onde o scroll não chega); a margem automática vira 0 quando
             não sobra espaço e a faixa passa a rolar normalmente. */
          & > :first-child {
            margin-left: auto;
          }
        `
      : css`
          grid-area: 1 / 2;
          margin-left: calc(var(--head-circle) / 2 - 20px);
        `}
  display: flex;
  gap: 6px;
  overflow-x: auto;
  /* Só overflow-x setado faz o overflow-y resolver para "auto" também (mesmo caso do BF2
     na CharacterBarsStrip): a faixa rolava na vertical sem barra. Os avatares ficam
     parados na vertical e só deslizam de lado, sem o gesto escapar para a página. */
  overflow-y: hidden;
  /* Folga para a sombra do avatar não ser cortada; a margem negativa devolve a posição. */
  padding-block: 2px;
  margin-block: -2px;
  overscroll-behavior-x: contain;
  scrollbar-width: none;
  /* A faixa fica sobre o mapa e não engole o toque dele; a rolagem começa nos avatares. */
  pointer-events: none;
  &::-webkit-scrollbar {
    display: none;
  }
`;

export const QueueButton = styled.button`
  /* 48 no círculo mínimo (104), ~68 no máximo (148): a mesma proporção do círculo. */
  --queue-avatar: calc(var(--head-circle) * 48 / 104);
  flex: 0 0 var(--queue-avatar);
  width: var(--queue-avatar);
  height: var(--queue-avatar);
  padding: 0;
  border: none;
  background: none;
  cursor: pointer;
  pointer-events: auto;
`;
