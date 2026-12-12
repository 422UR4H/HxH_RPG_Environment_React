import styled, { createGlobalStyle, css } from "styled-components";
import {
  ASIDE_NARROW_WIDTH,
  ASIDE_WIDTH,
  asideNarrowQuery,
  LANDSCAPE_TWO_COLUMN_QUERY,
  COMPACT_MASTER_COLUMN_WIDTH,
  COMPACT_QUEUE_COLUMN_WIDTH,
  MASTER_COLUMN_WIDTH,
  media,
  QUEUE_COLUMN_WIDTH,
  RAIL_WIDTH,
} from "../../styles/breakpoints";
import { colors } from "../../styles/tokens";
import { fadeMotion, slideBottomMotion, slideRightMotion, type MotionPhase } from "../../styles/motion";
import { iconButtonFx } from "../../styles/iconButtonFx";
import { closeAnchor, CLOSE_SIZE } from "../../styles/overhangClose";
import { scopedScrollbar, scrollbarPalettes, scrollbarTrackInset } from "../../styles/scrollbar";
import CloseButton from "../ions/CloseButton";
import { CARD_MIN_VISIBLE, RAIL_BAR_HEIGHT, SHEET_INITIAL_RATIO, SHEET_TAIL } from "./cardSheet";
import type { AsideMode, AsideWidthPhase } from "./MatchStageTemplate.types";

export { RAIL_BAR_HEIGHT };
/** Quanto o rodapé sobe acima dos 56 com o cartão aberto (o recorte do envio, `railNotch.ts`). */
export const RAIL_RAISE = 10;
/** A folga do cartão do painel até cada lado do palco. */
export const PANEL_CARD_MARGIN = 20;
/** A folga da ficha (folha) até cada lado da tela. */
const SHEET_MARGIN = 16;

// BF4: a gaveta (aside) é posicionada sobre o palco no celular em pé e precisa ficar
// acima de QUALQUER coisa que flutue sobre o mapa. Pilha de baixo para cima:
// - barra geral e botão de enquadrar do mapa: 30; pílula do relógio: 40;
// - o cartão do painel, ou o painel com a cabeça vazando (`PANEL_CARD_Z_INDEX`): 45, por trás da navegação;
// - avisos do palco (`StageNotices`, onde mora o MatchErrorBanner): 50;
// - painel do relógio do mestre (`CLOCK_PANEL_Z_INDEX`, em clockLayout.ts): 52;
// - folha de status do mestre ATRÁS da ficha, com o véu dela (`SHEET_BEHIND_Z_INDEX`): 52 — só quando a ficha abriu
//   depois dela (quem abriu por último fica na frente; a página guarda a ordem, `statusStack.ts`). Abaixo do véu da
//   ficha: tocar fora segue o véu da ficha. Fechada a ficha, a folha de status volta a 54;
// - véu transparente da ficha (`SHEET_SCRIM_Z_INDEX`, dentro do palco): 53;
// - a ficha (`SHEET_Z_INDEX`, folha ou caixa): 54. As folhas de status (`sheetFrame`) ficam nesta mesma camada, com o
//   véu delas em 53, e vencem a ficha pela ordem do DOM: aberta com a ficha já aberta, a de status fica na frente;
// - a navegação e os véus do painel e da gaveta (`NAV_Z_INDEX` = `SCRIM_Z_INDEX`): 55 — a
//   navegação fica por cima da folha, que desce por trás dela; o véu da gaveta, depois no
//   DOM, continua por cima da navegação;
// - a gaveta do Histórico (`ASIDE_DRAWER_Z_INDEX`): 60;
// - o Histórico em coluna: parado ou entrando, z auto (a ficha e a cabeça do painel ficam na frente dele);
//   saindo, desliza por cima do mapa em `ASIDE_EXIT_Z_INDEX` (53), abaixo da ficha (54) e do véu da navegação.
// Sem isso a barra geral fica desenhada por cima da gaveta e esconde as abas Histórico/
// Personagens quando ela está aberta em telas estreitas.
const ASIDE_DRAWER_Z_INDEX = 60;
/** A coluna saindo por cima do mapa: abaixo da ficha (54), para ela não ficar atrás do Histórico no meio da saída. */
const ASIDE_EXIT_Z_INDEX = 53;
const SCRIM_Z_INDEX = 55;
const NAV_Z_INDEX = 55;
const PANEL_CARD_Z_INDEX = 45;
export const SHEET_SCRIM_Z_INDEX = 53;
export const SHEET_Z_INDEX = 54;
/** A folha de status (e o véu dela) atrás da ficha que abriu depois: abaixo do véu da ficha. */
export const SHEET_BEHIND_Z_INDEX = 52;

/*
 * Larguras fixas das colunas, em px. São as medidas do computador, valendo também no tablet
 * deitado e no celular deitado: a coluna da esquerda não encolhe quando a tela encolhe.
 */
export { ASIDE_NARROW_WIDTH, ASIDE_WIDTH, MASTER_COLUMN_WIDTH };
/** Coluna da esquerda do jogador (Ação; a aba Ficha também, abaixo de `asideUp`). */
export const PLAYER_COLUMN_WIDTH = 340;
/** A aba Ficha do jogador a partir de `asideUp`. */
const PLAYER_SHEET_TAB_WIDTH = 420;
/** A ficha do mestre quando toma o lugar da coluna da esquerda. */
export const SHEET_COLUMN_WIDTH = 340;
/** A gaveta do Histórico no celular em pé. */
const ASIDE_DRAWER_WIDTH = `min(86%, ${ASIDE_WIDTH}px)`;

/* Coluna lateral do painel/fila: largura fixa, sem teto de altura, divisória à direita. */
const sideColumn = (width: string) => css`
  width: ${width};
  max-height: none;
  border-top: none;
  border-right: 1px solid ${colors.surfaceInput};
`;

/* Grade com o rail em pé e a fila embaixo do painel: mestre com colunas laterais (e celular deitado dividido). */
const queueSplitGrid = css`
  grid-template-columns: ${RAIL_WIDTH}px auto minmax(0, 1fr) auto;
  grid-template-rows: minmax(0, 1fr) minmax(0, 1fr);
  grid-template-areas:
    "rail panel stage aside"
    "rail queue stage aside";
`;

/* Grade de uma coluna de painel só: jogador com colunas laterais e celular deitado sem fila. */
const singleColumnGrid = css`
  grid-template-columns: ${RAIL_WIDTH}px auto minmax(0, 1fr) auto;
  grid-template-rows: minmax(0, 1fr);
  grid-template-areas: "rail panel stage aside";
`;

/* Fila e painel em colunas lado a lado, à esquerda do mapa: widescreen e celular deitado baixo e largo. */
const queueColumnsGrid = css`
  grid-template-columns: ${RAIL_WIDTH}px ${QUEUE_COLUMN_WIDTH}px ${MASTER_COLUMN_WIDTH}px minmax(0, 1fr) auto;
  grid-template-rows: minmax(0, 1fr);
  grid-template-areas: "rail queue panel stage aside";
`;

/*
 * Celular deitado baixo e largo: a mesma grade, mas a coluna do painel é `auto` (o painel tem 320
 * de largura própria), para a ficha de 340 alargar a coluna em vez de vazar sobre o mapa.
 */
const queueColumnsAutoGrid = css`
  ${queueColumnsGrid}
  grid-template-columns: ${RAIL_WIDTH}px ${QUEUE_COLUMN_WIDTH}px auto minmax(0, 1fr) auto;
`;

/* Duas colunas compactas: a mesma grade, com a fila de 200 (o painel segue `auto`: a ficha alarga a coluna). */
const queueColumnsCompactGrid = css`
  ${queueColumnsAutoGrid}
  grid-template-columns: ${RAIL_WIDTH}px ${COMPACT_QUEUE_COLUMN_WIDTH}px auto minmax(0, 1fr) auto;
`;

/* Empilhado largo (mestre, em pé de 900 a 1279 px): a fila à esquerda do painel de baixo. */
const stackedWideGrid = css`
  grid-template-columns: ${MASTER_COLUMN_WIDTH}px minmax(0, 1fr) auto;
  grid-template-rows: minmax(0, 1fr) minmax(0, 1fr) ${RAIL_BAR_HEIGHT}px;
  grid-template-areas:
    "stage stage aside"
    "queue panel panel"
    "rail rail rail";
`;

/* O Histórico vira coluna encaixada (tablet em pé, colunas laterais, celular deitado): sem sombra, sem véu. */
const asideColumn = (width: number) => css`
  position: relative;
  grid-area: aside;
  width: ${width}px;
  box-shadow: none;
  /* Sem a pilha da gaveta: a ficha, que abre por cima, passa na frente da coluna. */
  z-index: auto;
`;

/*
 * O Histórico em coluna SAINDO: não ocupa mais a coluna (a célula `auto` colapsa a 0 e o palco e o mapa
 * crescem por baixo dele), e desliza por cima do mapa, sem sombra, abaixo da ficha. Entrando é o contrário:
 * a célula é tomada no clique e o mapa se estende por baixo dela (`--aside-cover` no palco).
 * Absoluto na própria área "aside" da grade, que fica no canto direito. O "&&" vence o que mora em @media.
 */
const slidingOverMap = css`
  && {
    position: absolute;
    top: 0;
    bottom: 0;
    z-index: ${ASIDE_EXIT_Z_INDEX};
    box-shadow: none;
  }
`;

/* A ficha como caixa na área do palco, por cima do mapa e sem deslocá-lo. */
const sheetBox = (width: string) => css`
  position: relative;
  grid-area: stage;
  justify-self: start;
  inset: auto;
  height: 100%;
  width: ${width};
  /* Nunca passa da largura do palco: em tela estreita não pode vazar sobre a coluna do Histórico. */
  max-width: 100%;
  padding-bottom: 0;
  border-radius: 0;
  border-right: 1px solid ${colors.surfaceInput};
  box-shadow: 8px 0 24px ${colors.shadowStrong};
`;

/*
 * A ficha do mestre no lugar da coluna da esquerda (painel e fila somem enquanto ela está
 * aberta). Encaixada: sem sombra e sem canto. Ocupa a coluna 2 da grade (a do painel) em todas
 * as linhas; o véu transparente do palco continua, e tocar no mapa a fecha.
 */
const sheetColumn = css`
  position: relative;
  grid-column: 2;
  grid-row: 1 / -1;
  justify-self: stretch;
  inset: auto;
  height: 100%;
  width: ${SHEET_COLUMN_WIDTH}px;
  max-width: none;
  padding-bottom: 0;
  border-radius: 0;
  border-right: 1px solid ${colors.surfaceInput};
  box-shadow: none;
`;

/* Some com a zona enquanto a ficha ocupa o lugar dela. */
const hiddenBySheet = ({ $sheetInColumn }: { $sheetInColumn: boolean }) => $sheetInColumn && "display: none;";

export const Shell = styled.div`
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  height: 100dvh;
  overflow: hidden;
  background: ${colors.surfaceSidebar};
  color: ${colors.textPrimary};
  /* Spec §13: arrastar no mapa/HUD não pode virar seleção de texto. Campos continuam selecionáveis. */
  user-select: none;
  -webkit-user-select: none;
  /* Sem zoom de página (pinça ou toque duplo) na mesa: só o mapa dá zoom. O canvas mantém o
     none dele; sem isto a pinça sobre o véu ampliava a página. */
  touch-action: pan-x pan-y;

  & input,
  & textarea,
  & select {
    user-select: text;
    -webkit-user-select: text;
  }
`;

/** Altura da barra do topo da mesa (44 px + 1 px de borda): quem se ancora na tela toda sabe onde ela acaba. */
export const TOP_BAR_HEIGHT = 45;

export const TopBarZone = styled.header`
  min-height: ${TOP_BAR_HEIGHT - 1}px;
  border-bottom: 1px solid ${colors.surfaceInput};
`;

export const Middle = styled.div<{ $queue: boolean; $half: boolean }>`
  position: relative;
  display: grid;
  min-height: 0;
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: minmax(0, 1fr) ${({ $half }) => ($half ? "minmax(0, 1fr)" : "auto")} ${RAIL_BAR_HEIGHT}px;
  grid-template-areas:
    "stage"
    "panel"
    "rail";

  /* Tablet em pé: o empilhado do celular com o Histórico em coluna só na faixa do mapa; o painel
     e a navegação passam por baixo dele, na largura toda. */
  ${media.tabletPortrait} {
    grid-template-columns: minmax(0, 1fr) auto;
    grid-template-areas:
      "stage aside"
      "panel panel"
      "rail rail";
  }
  ${media.stackedWide} {
    ${({ $queue }) => $queue && stackedWideGrid}
  }
  ${media.side} {
    ${({ $queue }) => ($queue ? queueSplitGrid : singleColumnGrid)}
  }
  ${media.wideUp} {
    ${({ $queue }) => $queue && queueColumnsGrid}
  }
  /* O celular deitado vale sobre os outros: por último. */
  ${media.landscapePhone} {
    ${({ $queue }) => ($queue ? queueSplitGrid : singleColumnGrid)}
  }
  /* Baixo e largo: a mesma grade do widescreen, depois da regra do celular deitado. */
  ${media.landscapeTwoColumns} {
    ${({ $queue }) => $queue && queueColumnsAutoGrid}
  }
  /* Baixo e estreito: a fila de 200 ao lado do painel de 280. */
  ${media.landscapeTwoColumnsCompact} {
    ${({ $queue }) => $queue && queueColumnsCompactGrid}
  }
`;

/* O mapa ocupa o palco inteiro; tudo o mais flutua sobre ele (posição absoluta). */
export const StageZone = styled.main<{ $covered: boolean }>`
  grid-area: stage;
  position: relative;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  /* Histórico entrando em coluna: a célula já é dele e o palco já encolheu, mas o canvas do mapa continua com a
     largura antiga (--aside-cover, em CanvasWrapper) e vaza para a direita só por baixo da célula. Overflow
     visível + clip-path (não vira rolável, como overflow-x visível + overflow-y hidden viraria) recortando só a
     direita; o clip-path também cria o contexto de empilhamento que mantém o mapa (z 1) por baixo do Histórico. */
  &[data-aside-cover] {
    overflow: visible;
    clip-path: inset(0 calc(-1 * var(--aside-cover, 0px)) 0 0);
  }
  /* O pé do mapa coberto pelo cartão e/ou pela cabeça do painel: dicas e botões de canto sobem isto. */
  --stage-bottom-inset: ${({ $covered }) => ($covered ? "var(--panel-cover, 0px)" : "0px")};
  ${scopedScrollbar(scrollbarPalettes.earth)}

  ${media.side} {
    --stage-bottom-inset: 0px;
  }
`;

const railUpright = css`
  flex-direction: column;
  justify-content: flex-start;
  border-top: none;
  border-right: 1px solid ${colors.surfaceInput};
  --rail-item-flex: 0 0 auto;
  --rail-item-min-height: 64px;
  /* O cadeado do item bloqueado: no canto, não à direita do ícone (o RailNav lê). */
  --rail-lock-size: 18px;
  --rail-lock-top: 3px;
  --rail-lock-left: auto;
  --rail-lock-right: 6px;
`;

/* Com colunas laterais não há cartão nem recorte: o fundo e a transição global (ResetStyle) de sempre. */
const railCardOff = ({ $card }: { $card: boolean }) =>
  $card &&
  css`
    background: ${colors.surfaceSidebar};
    transition: color 200ms, background-color 200ms;
  `;

/* Rodapé deitado (empilhado) ou coluna em pé (colunas laterais). Um componente, duas formas; o RailNav lê as variáveis. */
export const RailZone = styled.nav<{ $card: boolean; $notched: boolean }>`
  grid-area: rail;
  position: relative;
  z-index: ${NAV_Z_INDEX};
  display: flex;
  flex-direction: row;
  justify-content: space-around;
  background: ${colors.surfaceSidebar};
  border-top: 1px solid ${colors.surfaceInput};
  --rail-item-flex: 1;
  --rail-item-min-height: auto;
  /* À frente do cartão. Com o recorte, quem pinta a barra é o SVG do RailNav; sem a transição de
     cor global, que apagaria o fundo aos poucos por dentro do recorte. */
  ${({ $card, $notched }) =>
    $card &&
    css`
      background: ${$notched ? "transparent" : colors.surfaceNav};
      border-top: none;
      transition: none;
    `}

  ${media.side} {
    ${railUpright}
    ${railCardOff}
  }
  ${media.landscapePhone} {
    ${railUpright}
    ${railCardOff}
    /* Cinco itens precisam caber na altura do celular deitado. */
    --rail-item-flex: 1 1 0;
    --rail-item-min-height: 0;
  }
`;

/*
 * O painel que empurra o mapa, com o conteúdo rolando por dentro (mestre): continua na linha dele, na
 * largura toda; só a cabeça, quando há uma, passa por cima do mapa. Quem rola é o mesmo com ou sem ela:
 * a lista não salta quando ela aparece.
 */
const innerScroll = ({ $inner, $head, $open }: { $inner: boolean; $head: boolean; $open: boolean }) =>
  $inner &&
  css`
    position: relative;
    z-index: ${$head ? PANEL_CARD_Z_INDEX : "auto"};
    display: ${$open ? "flex" : "none"};
    flex-direction: column;
    overflow: visible;
  `;

const innerScrollOff = ({ $inner, $open }: { $inner: boolean; $open: boolean }) =>
  $inner &&
  css`
    position: static;
    z-index: auto;
    display: ${$open ? "block" : "none"};
    overflow-x: hidden;
    overflow-y: auto;
  `;

/*
 * A janela por onde o cartão ou a ficha se arrasta por cima do mapa (empilhado), pela rolagem nativa dela. Não
 * recebe toque: o mapa descoberto continua do mapa. Quem rola é o gesto que começa no que se arrasta.
 */
const dragWindow = css`
  flex-direction: column;
  /* Conteúdo novo acima do que se vê não pode mexer na rolagem, que aqui é a altura do cartão. */
  overflow-anchor: none;
  overscroll-behavior: contain;
  pointer-events: none;
  background: transparent;
  scrollbar-width: none;
  &::-webkit-scrollbar {
    display: none;
  }
  /* Descendo, só a animação mexe na rolagem: o dedo que seguia no cartão brigaria com ela. */
  &[data-closing] {
    overflow-y: hidden;
  }
`;

const dragWindowOff = css`
  scroll-padding-bottom: auto;
  pointer-events: auto;
  background: ${colors.surfaceSidebar};
  scrollbar-width: auto;
  &::-webkit-scrollbar {
    display: block;
  }
`;

/* O que se arrasta: o conteúdo, a folga e a faixa atrás da navegação. Só isto limita até onde sobe. */
const dragSurface = css`
  box-sizing: border-box;
  flex: 0 0 auto;
  padding-bottom: ${RAIL_BAR_HEIGHT + SHEET_TAIL}px;
  pointer-events: auto;
  background: ${colors.surfaceSidebar};
  border-radius: 22px 22px 0 0;
`;

/*
 * O painel como cartão por cima do mapa (empilhado). A zona cobre o palco (não a linha do painel, que fica
 * vazia: o mapa não muda de altura e, no tablet em pé, o cartão não passa sobre o Histórico) mais a faixa
 * atrás da navegação, onde o recorte mostra o cartão.
 */
const panelCard = ({ $card, $open }: { $card: boolean; $open: boolean }) =>
  $card &&
  css`
    grid-area: stage;
    align-self: start;
    position: relative;
    z-index: ${PANEL_CARD_Z_INDEX};
    display: ${$open ? "flex" : "none"};
    height: calc(100% + ${RAIL_BAR_HEIGHT}px);
    max-height: none;
    margin-bottom: -${RAIL_BAR_HEIGHT}px;
    /* O foco do teclado não para atrás do rodapé levantado nem do botão redondo. */
    scroll-padding-bottom: ${RAIL_BAR_HEIGHT + 30}px;
    border-top: none;
    ${dragWindow}
  `;

/* Desfaz o `panelCard`, propriedade por propriedade (altura e bordas são do `sideColumn`). */
const panelCardOff = ({ $card, $open }: { $card: boolean; $open: boolean }) =>
  $card &&
  css`
    grid-area: panel;
    align-self: auto;
    position: static;
    z-index: auto;
    display: ${$open ? "block" : "none"};
    height: auto;
    margin-bottom: 0;
    ${dragWindowOff}
  `;

/*
 * Do tamanho do palco (na ficha, do que há entre o header e o rodapé), transparente: rolado até o fim dele, o
 * cartão cobre o palco. Assim a altura visível do cartão é o próprio scrollTop da zona (`useCardSheet`).
 */
export const CardSpacer = styled.div<{ $card: boolean }>`
  display: ${({ $card }) => ($card ? "block" : "none")};
  flex: 0 0 calc(100% - ${RAIL_BAR_HEIGHT}px);

  ${media.side} {
    display: none;
  }
`;

export const CardSurface = styled.div<{ $card: boolean }>`
  ${dragSurface}
  display: ${({ $card }) => ($card ? "block" : "contents")};
  min-height: ${CARD_MIN_VISIBLE + RAIL_BAR_HEIGHT}px;
  margin: 0 ${PANEL_CARD_MARGIN}px;
  box-shadow: 0 -6px 24px ${colors.shadowStrong};
  /* O círculo e as barras fazem parte do cartão: o gesto que começa neles não é do mapa. */
  --head-events: ${({ $card }) => ($card ? "auto" : "none")};
  /* Descendo, o toque já é do mapa: o cartão que some não segura gesto nem clique. */
  [data-closing] > & {
    pointer-events: none;
    --head-events: none;
  }

  ${media.side} {
    display: contents;
    --head-events: none;
  }
`;

/* O conteúdo, sem a folga nem a altura mínima: é dele que sai a altura medida. */
export const CardContent = styled.div<{ $card: boolean }>`
  display: ${({ $card }) => ($card ? "flow-root" : "contents")};

  ${media.side} {
    display: contents;
  }
`;

/* Nas colunas laterais o painel só troca de seção: sem movimento, e saindo some no ato. */
const panelMotionOff = ({ $phase }: { $phase: MotionPhase }) => css`
  animation: none;
  ${$phase === "exit" &&
  css`
    && {
      display: none;
    }
  `}
`;

export const PanelZone = styled.section<{
  $phase: MotionPhase;
  $open: boolean;
  $card: boolean;
  $head: boolean;
  $inner: boolean;
  $wide: boolean;
  $queue: boolean;
  $half: boolean;
  $columnWidth: number;
  $sheetInColumn: boolean;
}>`
  grid-area: panel;
  display: ${({ $open }) => ($open ? "block" : "none")};
  max-height: ${({ $half }) => ($half ? "none" : "46dvh")};
  overflow-y: auto;
  /* Coluna lateral nunca rola na horizontal; o conteúdo é que cabe. */
  overflow-x: hidden;
  overscroll-behavior: contain;
  background: ${colors.surfaceSidebar};
  border-top: 1px solid ${colors.surfaceInput};
  /* A ficha (painel largo) é tela escura e fica com a barra dela. */
  ${({ $wide }) => !$wide && scopedScrollbar(scrollbarPalettes.earth)}
  ${panelCard}
  ${innerScroll}
  /* Empilhado, abre e fecha deslizando de baixo; a zona fica no layout até o fim da saída. */
  ${({ $phase }) => slideBottomMotion($phase)}
  ${({ $phase }) =>
    $phase === "exit" &&
    css`
      pointer-events: none;
    `}

  ${media.side} {
    ${panelMotionOff}
    ${({ $columnWidth }) => sideColumn(`${$columnWidth}px`)}
    ${panelCardOff}
    ${innerScrollOff}
  }
  ${media.asideUp} {
    ${panelMotionOff}
    ${({ $queue, $wide }) =>
      sideColumn(`${$queue ? MASTER_COLUMN_WIDTH : $wide ? PLAYER_SHEET_TAB_WIDTH : PLAYER_COLUMN_WIDTH}px`)}
  }
  ${media.sideBelowAsideUp} {
    ${hiddenBySheet}
  }
  /* O celular deitado vale sobre os outros: por último. */
  ${media.landscapePhone} {
    ${panelMotionOff}
    ${({ $columnWidth }) => sideColumn(`${$columnWidth}px`)}
    ${panelCardOff}
    ${innerScrollOff}
    ${hiddenBySheet}
  }
  /* Duas colunas compactas: o painel do mestre tem 280, e a ficha alarga a coluna. */
  ${media.landscapeTwoColumnsCompact} {
    ${({ $queue }) => $queue && sideColumn(`${COMPACT_MASTER_COLUMN_WIDTH}px`)}
  }
`;

/* Mede a largura do painel fixo. Some com as colunas laterais, onde nada cobre o mapa: a medida vira 0. */
export const PanelProbeBox = styled.div`
  position: absolute;
  inset: 0;
  visibility: hidden;
  pointer-events: none;

  ${media.side} {
    display: none;
  }
`;

/* A fila fixa do mestre: coluna de baixo da esquerda; no widescreen, coluna própria. */
export const QueueZone = styled.section<{ $columnWidth: number; $sheetInColumn: boolean }>`
  grid-area: queue;
  display: none;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  overscroll-behavior: contain;
  ${scopedScrollbar(scrollbarPalettes.earth)}
  background: ${colors.surfaceRecessed};
  border-top: 1px solid ${colors.surfaceInput};
  border-right: 1px solid ${colors.surfaceInput};

  ${media.side} {
    display: block;
    width: ${({ $columnWidth }) => $columnWidth}px;
  }
  ${media.asideUp} {
    width: ${MASTER_COLUMN_WIDTH}px;
  }
  ${media.wideUp} {
    width: ${QUEUE_COLUMN_WIDTH}px;
    border-top: none;
  }
  ${media.stackedWide} {
    display: block;
    width: ${MASTER_COLUMN_WIDTH}px;
  }
  ${media.sideBelowAsideUp} {
    ${hiddenBySheet}
  }
  ${media.landscapePhone} {
    display: block;
    width: ${({ $columnWidth }) => $columnWidth}px;
    border-top: 1px solid ${colors.surfaceInput};
    ${hiddenBySheet}
  }
  /* Em duas colunas a fila tem coluna própria e continua visível com a ficha aberta. */
  ${media.landscapeTwoColumns} {
    display: block;
    width: ${QUEUE_COLUMN_WIDTH}px;
    border-top: none;
  }
  ${media.landscapeTwoColumnsCompact} {
    display: block;
    width: ${COMPACT_QUEUE_COLUMN_WIDTH}px;
    border-top: none;
  }
`;

/*
 * Empilhado (celular e tablet em pé): a janela por onde a folha se arrasta, sobre o Middle inteiro, por trás da
 * navegação. Com colunas laterais abaixo de `asideUp` e no celular deitado: no lugar da coluna da esquerda. A partir de
 * `asideUp`: caixa sobre o mapa.
 */
export const SheetZone = styled.aside<{ $open: boolean; $queue: boolean }>`
  position: absolute;
  inset: 0;
  z-index: ${SHEET_Z_INDEX};
  display: ${({ $open }) => ($open ? "flex" : "none")};
  box-sizing: border-box;
  overflow: hidden auto;
  /* O foco do teclado não para atrás do rodapé. */
  scroll-padding-bottom: ${RAIL_BAR_HEIGHT + 6}px;
  ${dragWindow}

  ${media.side} {
    display: ${({ $open }) => ($open ? "block" : "none")};
    overflow: visible;
    ${dragWindowOff}
  }
  ${media.sideBelowAsideUp} {
    ${sheetColumn}
  }
  ${media.asideUp} {
    ${sheetBox("clamp(340px, calc(100% - 300px), 420px)")}
  }
  /* O celular deitado vale sobre os outros: por último. */
  ${media.landscapePhone} {
    ${sheetColumn}
  }
  /* Em duas colunas a ficha toma só a coluna do painel (a 3); a fila continua na 2. */
  ${media.landscapeTwoColumns} {
    ${({ $queue }) =>
      $queue &&
      css`
        grid-column: 3;
        width: ${SHEET_COLUMN_WIDTH}px;
      `}
  }
  ${media.landscapeTwoColumnsCompact} {
    ${({ $queue }) =>
      $queue &&
      css`
        grid-column: 3;
        width: ${SHEET_COLUMN_WIDTH}px;
      `}
  }
`;

/* A folha. Enquanto carrega (ou com pouco a mostrar), da altura em que abre. */
export const SheetSurface = styled.div`
  ${dragSurface}
  position: relative;
  margin: 0 ${SHEET_MARGIN}px;
  min-height: ${SHEET_INITIAL_RATIO * 100}%;
  box-shadow: 0 -8px 30px ${colors.shadowStrong};
  [data-closing] > & {
    pointer-events: none;
  }

  ${media.side} {
    display: contents;
  }
`;

/* O conteúdo: recorta os cantos da folha, de onde o X vaza. Com colunas laterais é quem rola. */
export const SheetBody = styled.div`
  overflow: hidden;
  border-radius: inherit;
  ${scrollbarTrackInset(22)}

  ${media.side} {
    height: 100%;
    overflow: hidden auto;
    overscroll-behavior: contain;
    border-radius: 0;
  }
`;

/*
 * O X da ficha: o desenho vaza 10 px acima e 10 px à direita da folha (a medida única de `closeAnchor`). A folha
 * tem 16 px de margem até a borda da tela, então os 10 px cabem sem cortar na zona.
 */
export const SheetCloseX = styled.button`
  ${closeAnchor()}
  z-index: 1;
  background: none;
  border: none;
  padding: 0;
  cursor: pointer;
  line-height: 0;
  ${iconButtonFx(1.15)}

  /* O X é só da folha (empilhado). */
  ${media.side} {
    display: none;
  }
`;

export const SheetCloseIcon = styled(CloseButton)`
  width: ${CLOSE_SIZE}px;
  height: ${CLOSE_SIZE}px;
  opacity: 1;
`;

/* Véu transparente sobre o mapa: o toque fecha a ficha sem selecionar nada. */
export const SheetScrim = styled.div`
  position: absolute;
  inset: 0;
  z-index: ${SHEET_SCRIM_Z_INDEX};
  background: transparent;
`;

/** O botão de largura do Histórico: quadrado de 56 px, a cavalo na borda esquerda da superfície. */
const WIDTH_BUTTON_SIZE = 56;

/*
 * Quantos px do botão ficam DENTRO da superfície do Histórico (os 28 restantes pendem sobre o mapa).
 * Uma parte menor por dentro, porque a coluna de 200 px é apertada; a maior por cima do mapa, que
 * fica livre no meio da altura, à direita. A seta visível tem ~40 px de largura dentro da caixa de
 * 56 px (proporção 203:156, girada), centrada: o recuo é contado da caixa, não da seta (~20 px da
 * seta ficam por dentro e ~20 por fora).
 */
const WIDTH_BUTTON_INSET = 28;

/* O movimento da largura: a superfície (e o botão, na borda dela) desliza a diferença entre 280 e 200. */
const widthMotion = (phase: AsideWidthPhase) =>
  slideRightMotion(phase === null ? null : phase === "widen" ? "enter" : "exit", `${ASIDE_WIDTH - ASIDE_NARROW_WIDTH}px`);

/*
 * A célula do Histórico na grade. Gaveta sobre o mapa no celular em pé (com sombra e véu). Em coluna
 * encaixada (tablet em pé só na faixa do mapa, colunas laterais, celular deitado) tem 280, ou 200
 * quando o mapa ficaria com menos de `MAP_MIN_WIDTH` (`media.asideNarrow`). Quem rola e desenha é a
 * superfície (`AsideSurface`); nos modos ampliados ela transborda da célula para a esquerda, por
 * cima do mapa, sem mexer na grade.
 */
export const AsideZone = styled.aside<{
  $open: boolean;
  $mode: AsideMode;
  $queue: boolean;
  $columnWidth: number;
  $phase: MotionPhase;
}>`
  position: absolute;
  top: 0;
  right: 0;
  bottom: ${RAIL_BAR_HEIGHT}px;
  width: ${ASIDE_DRAWER_WIDTH};
  z-index: ${ASIDE_DRAWER_Z_INDEX};
  display: ${({ $open }) => ($open ? "block" : "none")};
  background: ${colors.surfaceSidebar};
  box-shadow: -8px 0 24px ${colors.shadowStrong};
  /* Entra e sai pela borda direita (só transform): a célula fica no layout até o fim da saída. A distância
     passa da própria largura para levar junto a sombra; ampliado, a célula tem largura 0 e a superfície vaza. */
  ${({ $phase }) => slideRightMotion($phase, "calc(100% + 40px)")}
  ${({ $phase }) =>
    $phase === "exit" &&
    css`
      pointer-events: none;
    `}

  ${media.tabletPortrait} {
    ${asideColumn(ASIDE_WIDTH)}
    ${({ $phase }) => $phase === "exit" && slidingOverMap}
  }
  ${media.side} {
    ${asideColumn(ASIDE_WIDTH)}
    ${({ $phase }) => $phase === "exit" && slidingOverMap}
  }
  ${media.landscapePhone} {
    ${asideColumn(ASIDE_WIDTH)}
    ${({ $phase }) => $phase === "exit" && slidingOverMap}
  }
  /* 200 só quando, descontadas as colunas à esquerda e os 280, sobra menos de MAP_MIN_WIDTH de mapa. */
  ${({ $columnWidth }) => css`
    ${media.asideNarrow($columnWidth)} {
      width: ${ASIDE_NARROW_WIDTH}px;
    }
  `}
  /* Com fila, em duas colunas a fila também fica à esquerda do mapa (declarada depois). */
  ${({ $queue }) =>
    $queue &&
    css`
      @media ${LANDSCAPE_TWO_COLUMN_QUERY} and ${asideNarrowQuery(QUEUE_COLUMN_WIDTH + MASTER_COLUMN_WIDTH)} {
        width: ${ASIDE_NARROW_WIDTH}px;
      }
    `}
  /* Modos ampliados (só em tela estreita). O styled-components escreve as declarações soltas ANTES
     dos blocos @media, então "por último no código" não basta: o "&&" dobra a especificidade para
     vencer a largura e o z-index: auto da coluna, que moram em @media. */
  ${({ $mode }) =>
    $mode === "expanded" &&
    css`
      && {
        width: 0;
        --slide-from: ${ASIDE_WIDTH + 40}px;
        z-index: ${ASIDE_DRAWER_Z_INDEX};
      }
    `}
  ${({ $mode }) =>
    $mode === "expandedOverDocked" &&
    css`
      && {
        --slide-from: ${ASIDE_WIDTH + 40}px;
        z-index: ${ASIDE_DRAWER_Z_INDEX};
      }
    `}
`;

/* A superfície do Histórico: o que rola. Ampliada, tem 280, sombra da gaveta e vaza para a esquerda da célula. */
export const AsideSurface = styled.div<{
  $expanded: boolean;
  $cardOpen: boolean;
  $headOut: boolean;
  $widthPhase: AsideWidthPhase;
}>`
  position: absolute;
  top: 0;
  bottom: 0;
  right: 0;
  width: ${({ $expanded }) => ($expanded ? `${ASIDE_WIDTH}px` : "100%")};
  overflow-y: auto;
  /* Coluna lateral nunca rola na horizontal; o conteúdo é que cabe. */
  overflow-x: hidden;
  ${scopedScrollbar(scrollbarPalettes.earth)}
  background: ${colors.surfaceSidebar};
  border-left: 1px solid ${colors.surfaceInput};
  box-shadow: ${({ $expanded }) => ($expanded ? `-8px 0 24px ${colors.shadowStrong}` : "none")};
  ${({ $widthPhase }) => widthMotion($widthPhase)}

  /* Em coluna acima do rodapé: a barra levantada cobriria o fim do conteúdo. */
  ${({ $cardOpen }) =>
    $cardOpen &&
    css`
      ${media.tabletPortrait} {
        padding-bottom: ${RAIL_RAISE}px;
      }
    `}
  /* A cabeça do painel fixo (largura toda) passa sobre o pé da coluna. O espaço não é padding daqui
     (viraria uma faixa parada no pé): quem rola por dentro (Histórico, Personagens) o põe no fim da
     própria lista com --aside-end-room, para o último item subir acima da cabeça. */
  ${({ $headOut }) =>
    $headOut &&
    css`
      ${media.tabletPortrait} {
        --aside-end-room: var(--panel-cover, 0px);
      }
    `}
`;

/*
 * Ampliar/reduzir o Histórico: a cavalo na borda esquerda da superfície (28 px por dentro, 28 por
 * cima do mapa), no meio da altura, onde nunca cobre o "Barras" da barra geral. Mora na célula, não
 * na superfície que rola, para poder vazar.
 */
export const AsideWidthButton = styled.button<{ $mode: AsideMode; $widthPhase: AsideWidthPhase }>`
  position: absolute;
  /* Centrado sem transform: o transform é da animação de largura, que o botão faz junto com a borda. */
  top: calc(50% - ${WIDTH_BUTTON_SIZE / 2}px);
  ${({ $widthPhase }) => widthMotion($widthPhase)}
  left: ${({ $mode }) => {
    // A borda esquerda da superfície em relação à célula: 0 (200), -280 (ampliado sozinho), -80 (sobre o encaixado).
    const surfaceLeft =
      $mode === "expanded" ? -ASIDE_WIDTH : $mode === "expandedOverDocked" ? ASIDE_NARROW_WIDTH - ASIDE_WIDTH : 0;
    return surfaceLeft - (WIDTH_BUTTON_SIZE - WIDTH_BUTTON_INSET);
  }}px;
  z-index: ${ASIDE_DRAWER_Z_INDEX};
  display: flex;
  align-items: center;
  justify-content: center;
  width: ${WIDTH_BUTTON_SIZE}px;
  height: ${WIDTH_BUTTON_SIZE}px;
  padding: 0;
  background: none;
  border: none;
  cursor: pointer;
  line-height: 0;
  ${iconButtonFx(1.15)}
`;

/* A seta do ion aponta para baixo; girada, aponta ‹ (ampliar, para o lado do mapa) ou › (reduzir). */
export const AsideWidthIcon = styled.span<{ $expanded: boolean }>`
  display: block;
  width: 52px;
  height: 52px;
  transform: rotate(${({ $expanded }) => ($expanded ? -90 : 90)}deg);

  & img {
    display: block;
    width: 100%;
    height: 100%;
  }
`;

/* Véu transparente sobre o Middle inteiro, por baixo do Histórico ampliado: o toque o fecha sem selecionar nada. */
export const AsideExpandScrim = styled.div`
  position: absolute;
  inset: 0;
  z-index: ${SCRIM_Z_INDEX};
  background: transparent;
`;

/* Véu sobre o palco inteiro: só existe no empilhado (com colunas laterais o painel é coluna). */
export const PanelScrim = styled.div`
  position: absolute;
  inset: 0;
  z-index: ${SCRIM_Z_INDEX};
  background: ${colors.overlayScrim};

  ${media.side} {
    display: none;
  }
`;

/* Véu sobre o resto da partida (filho do Middle), por baixo da gaveta; só existe no celular em pé. */
export const AsideScrim = styled.div<{ $phase: MotionPhase }>`
  position: absolute;
  inset: 0;
  z-index: ${SCRIM_Z_INDEX};
  background: ${colors.overlayScrim};
  ${({ $phase }) => fadeMotion($phase)}
  ${({ $phase }) =>
    $phase === "exit" &&
    css`
      pointer-events: none;
    `}

  ${media.tabletPortrait} {
    display: none;
  }
  ${media.side} {
    display: none;
  }
`;

/**
 * Sem o gesto de "voltar" do navegador na mesa. No Chrome (Android) um arraste lateral que a página não
 * rola vira navegação de histórico, com a seta no ponto do dedo: a faixa de avatares, as pílulas de alvo e a
 * faixa da coluna esquerda não rolam quando cabem, então o gesto chega à página. O `contain` delas só vale
 * quando rolam; aqui o corte é na raiz. Montado só com a mesa (como o `WorldScrollbar`), então nada muda
 * fora dela; nenhuma rolagem horizontal da mesa depende de passar o gesto adiante.
 */
export const MatchOverscrollGuard = createGlobalStyle`
  html, body, #root {
    overscroll-behavior-x: none;
  }
`;
