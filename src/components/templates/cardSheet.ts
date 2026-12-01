/*
 * As alturas do cartão que se arrasta, em px visíveis acima do rodapé. O `useCardSheet` mede e rola; a
 * conta mora aqui. O espaçador que vem antes do cartão tem a altura do palco, então a altura visível É o
 * `scrollTop` da zona.
 */
import { headOverhang } from "./matchHeadGeometry";

/** Abaixo disto o cartão arrastado recolhe. */
export const CARD_MIN_VISIBLE = 96;
const INITIAL_WINDOW_RATIO = 0.46;
const COMPACT_MAX = 150;
const COMPACT_STAGE_RATIO = 0.25;
/** Até onde do palco o cartão erguido empurra dicas, botões de canto e o enquadramento. */
const COVER_STAGE_RATIO = 0.6;

export type CardMeasures = {
  /** Altura natural do conteúdo. */
  content: number;
  stage: number;
  windowHeight: number;
};

export type CardHeight = {
  /** A última altura posta pelo código ou vista na rolagem. */
  visible: number;
  /** O palco em que ela valia. */
  stage: number;
  /** A pessoa já ajustou a altura: conteúdo novo não a muda. */
  moved: boolean;
  /** Durante a escolha no mapa, encolhido: a altura a devolver. */
  beforePick: number | null;
};

export const initialVisible = ({ content, stage, windowHeight }: CardMeasures): number =>
  Math.min(stage, Math.max(CARD_MIN_VISIBLE, Math.min(content, Math.round(windowHeight * INITIAL_WINDOW_RATIO))));

export const compactVisible = (current: number, stage: number): number =>
  Math.max(CARD_MIN_VISIBLE, Math.min(current, COMPACT_MAX, Math.round(stage * COMPACT_STAGE_RATIO)));

/** Só o gesto da pessoa recolhe: a abertura, um resize ou o elástico do iOS passam por baixo do limite sozinhos. */
export const shouldCollapse = ({ visible, interacted }: { visible: number; interacted: boolean }): boolean =>
  interacted && visible < CARD_MIN_VISIBLE;

/** Rolagem que o código não pôs. Com o palco mudado, quem mexeu foi o navegador, prendendo a rolagem. */
export const isUserMove = (h: CardHeight, { top, stage }: { top: number; stage: number }): boolean =>
  stage === h.stage && Math.abs(top - h.visible) > 1;

/** A altura depois de o conteúdo ou o palco mudar. */
export function nextHeight(h: CardHeight, m: CardMeasures): number {
  if (h.beforePick !== null) return compactVisible(h.visible, m.stage);
  if (!h.moved) return initialVisible(m);
  // Erguido além do palco, o conteúdo já rola por trás do header: continua onde está.
  return h.visible > h.stage ? h.visible : Math.min(h.visible, m.stage);
}

/** A altura quando a escolha no mapa termina. */
export function afterPick(h: CardHeight, m: CardMeasures): number {
  if (h.beforePick === null) return h.visible;
  return h.moved ? h.beforePick : initialVisible(m);
}

/** Quanto do pé do mapa o cartão cobre, com o círculo que vaza. */
export const cardCover = (visible: number, stage: number, cardWidth: number): number =>
  Math.min(visible, Math.round(stage * COVER_STAGE_RATIO)) + headOverhang(cardWidth);
