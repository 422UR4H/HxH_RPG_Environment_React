/*
 * As alturas do que se arrasta por cima do mapa (o cartão da ação e a ficha), em px visíveis acima do rodapé.
 * O `useCardSheet` mede e rola; a conta mora aqui. O espaçador que vem antes do cartão tem a altura do palco
 * (na ficha, a de tudo que há entre o header e o rodapé), então a altura visível É o `scrollTop` da zona.
 */
import { MOTION_CLOSE_MS, MOTION_OPEN_MS } from "../../styles/motion";
import { CIRCLE_RISE, CIRCLE_SHADOW, headCircleSize, headOverhang } from "./matchHeadGeometry";

/** Altura do rodapé: o rail deita no empilhado (em pé até 1279 px); com colunas laterais (`media.side`) ele é coluna. */
export const RAIL_BAR_HEIGHT = 56;
/** Abaixo disto o cartão arrastado recolhe. */
export const CARD_MIN_VISIBLE = 96;
/** Quanto o cartão sobe além do fim do conteúdo. */
export const SHEET_TAIL = 24;
const INITIAL_WINDOW_RATIO = 0.46;
/** A ficha abre com o topo a 20% da altura entre o header e o fim da tela. */
export const SHEET_INITIAL_RATIO = 0.8;
const COMPACT_MAX = 150;
const COMPACT_STAGE_RATIO = 0.25;
/** Duas voltas da roda (ou do trackpad) mais próximas que isto são o mesmo gesto. */
export const WHEEL_GAP_MS = 250;
/** Fora do cartão, o gesto ainda pode ganhar velocidade por este tempo e seguir dele. */
const WHEEL_PUSH_MS = 800;
/** Depois disso só a inércia, que nunca acelera, segue dele, e no máximo até aqui. */
export const WHEEL_BURST_MS = 2000;
/** Até onde do palco o cartão erguido empurra dicas, botões de canto e o enquadramento. */
const COVER_STAGE_RATIO = 0.6;

export type CardMeasures = {
  /** Altura natural do conteúdo. */
  content: number;
  /** A parte dele que conta na altura inicial (`data-panel-below` é o que vem depois); sem dobra, tudo. */
  fold: number;
  stage: number;
  windowHeight: number;
};

export type CardLimits = {
  stage: number;
  initial: number;
  /** O fim do conteúdo + a folga. O CSS do cartão já para ali; aqui, para saber quando o navegador o prendeu. */
  max: number;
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

/** Subir é mais longo que descer: a folha chega devagar e sai logo. */
export const SHEET_OPEN_MS = MOTION_OPEN_MS;
export const SHEET_CLOSE_MS = MOTION_CLOSE_MS;

/**
 * A altura visível `elapsed` ms depois de começar a abrir (`open`: rápida no começo, assentando no fim, como a
 * folha nativa) ou fechar (`close`: acelera, como algo que se solta). Passada a duração, o alvo exato.
 */
export function sheetMotionAt(
  from: number,
  to: number,
  elapsed: number,
  kind: "open" | "close",
  /** Fechar que continua o gesto da pessoa (arraste, roda): desacelera em vez de acelerar, sem parar o que já descia. */
  continuing = false,
  /** A velocidade (px/ms) com que o gesto descia: a continuação parte dela, sem tranco. Sem ela, a curva de sempre. */
  velocity?: number,
): number {
  if (kind === "close" && continuing && velocity !== undefined && velocity > 0) {
    // Mais rápido que a curva de sempre no começo (3 × distância / duração): acaba antes, sem frear à toa.
    const duration = Math.min(SHEET_CLOSE_MS, (3 * Math.abs(from - to)) / velocity);
    return glideAt(from, to, elapsed, velocity, duration);
  }
  const duration = kind === "open" ? SHEET_OPEN_MS : SHEET_CLOSE_MS;
  if (elapsed >= duration) return to;
  if (elapsed <= 0) return from;
  const t = elapsed / duration;
  const eased = kind === "open" || continuing ? 1 - (1 - t) ** 3 : t ** 3;
  return from + (to - from) * eased;
}

/**
 * De `from` até `to` em `duration` ms, partindo a `velocity` px/ms e chegando parada (cúbica de Hermite). Nunca
 * passa do alvo: a inclinação inicial fica entre 0 e 3 × a média, o que mantém a curva sempre no mesmo sentido.
 */
export function glideAt(from: number, to: number, elapsed: number, velocity: number, duration: number): number {
  const distance = Math.abs(from - to);
  if (elapsed >= duration || distance === 0) return to;
  if (elapsed <= 0) return from;
  const s = Math.min(3, Math.max(0, (Math.abs(velocity) * duration) / distance));
  const u = elapsed / duration;
  const eased = s * u + (3 - 2 * s) * u ** 2 + (s - 2) * u ** 3;
  return from + (to - from) * eased;
}

/** Quanto leva para parar em `distance` px partindo a `velocity` px/ms, freando por igual. */
export const settleDuration = (distance: number, velocity: number): number =>
  velocity > 0 ? (2 * distance) / velocity : 0;

/*
 * A inércia nativa do toque no Chrome (`ui::FlingCurve`): posição(t) = α·e^(−γt) − β·t − α, em px e segundos. Partindo
 * de v px/s ela anda v/γ − (β/γ)·ln(1 + v/β) até parar. Medido no Chrome headless da mesa: 1 px/ms anda ~180 px.
 */
const FLING_BETA = 172;
const FLING_GAMMA = 3.7;

/** Até onde a inércia nativa leva a ficha partindo de `velocity` px/ms. */
export function flingDistance(velocity: number): number {
  const v = Math.abs(velocity) * 1000;
  if (v === 0) return 0;
  return v / FLING_GAMMA - (FLING_BETA / FLING_GAMMA) * Math.log(1 + v / FLING_BETA);
}

/** Quanto do fim do arraste conta na velocidade ao soltar (o mesmo horizonte do Android). */
const RELEASE_WINDOW_MS = 100;
/** O dedo parado por mais que isto antes de soltar não lança nada. */
const RELEASE_STOPPED_MS = 40;

/**
 * A velocidade do dedo ao soltar, em px/ms (positiva descendo, que é a ficha descendo), pelos pontos dos últimos
 * 100 ms do arraste. Zero com o dedo parado antes de soltar.
 */
export function releaseVelocity(samples: readonly { t: number; y: number }[], end: number): number {
  const last = samples[samples.length - 1];
  if (!last || end - last.t > RELEASE_STOPPED_MS) return 0;
  const first = samples.find((p) => last.t - p.t <= RELEASE_WINDOW_MS) ?? last;
  if (last.t === first.t) return 0;
  return (last.y - first.y) / (last.t - first.t);
}

/**
 * O que fazer com a inércia ao soltar o dedo, decidido antes de ela andar: a rolagem nativa corre no compositor e o
 * JS só a vê depois, então segurá-la numa linha durante o caminho só corrige depois de passar (a ficha afundava e
 * voltava). Só vale para o gesto que começou acima da altura inicial e foi solto nela ou acima:
 * - `watch`: a inércia para acima da inicial sozinha; se passar dela mesmo assim, fecha (passou, já era).
 * - `settle`: pararia entre o mínimo e a inicial: a ficha desacelera e para na inicial, sem passar.
 * - `close`: passaria do mínimo: fecha no mesmo gesto.
 * - `native`: nada a decidir (o gesto começou na inicial ou abaixo, o dedo já a levou abaixo dela, ou sobe).
 */
export type CoastPlan = "native" | "watch" | "settle" | "close";

export function coastPlan({
  start,
  lifted,
  velocity,
  initial,
}: {
  start: number;
  lifted: number;
  /** px/ms, positiva descendo. */
  velocity: number;
  initial: number;
}): CoastPlan {
  if (start <= initial + 1 || lifted < initial - 1 || velocity < 0) return "native";
  const lands = lifted - flingDistance(velocity);
  if (lands >= initial) return "watch";
  return lands < CARD_MIN_VISIBLE ? "close" : "settle";
}

/** A altura em que algo abre, antes de presa entre a mínima e o palco. */
export type InitialHeight = (m: CardMeasures) => number;

export const cardInitial: InitialHeight = ({ fold, windowHeight }) =>
  Math.min(fold, Math.round(windowHeight * INITIAL_WINDOW_RATIO));

/** Carregando ou não, a mesma. */
export const sheetInitial: InitialHeight = ({ stage }) =>
  Math.round((stage + RAIL_BAR_HEIGHT) * SHEET_INITIAL_RATIO) - RAIL_BAR_HEIGHT;

export function cardLimits(m: CardMeasures, initialHeight: InitialHeight = cardInitial): CardLimits {
  const initial = Math.min(m.stage, Math.max(CARD_MIN_VISIBLE, initialHeight(m)));
  return { stage: m.stage, initial, max: Math.max(initial, m.content + SHEET_TAIL) };
}

export const compactVisible = (current: number, stage: number): number =>
  Math.max(CARD_MIN_VISIBLE, Math.min(current, COMPACT_MAX, Math.round(stage * COMPACT_STAGE_RATIO)));

/** Só a pessoa recolhe: a abertura, um resize ou o elástico do iOS passam por baixo do limite sozinhos. */
export const shouldCollapse = ({ visible, interacted }: { visible: number; interacted: boolean }): boolean =>
  interacted && visible < CARD_MIN_VISIBLE;

/**
 * Rolagem que o código não pôs. Com o palco mudado ou o conteúdo encolhido, o navegador prende a rolagem; além
 * do limite só o elástico do iOS chega.
 */
export const isUserMove = (
  h: CardHeight,
  { top, stage, max }: { top: number; stage: number; max: number },
): boolean => stage === h.stage && Math.abs(Math.min(top, max) - Math.min(h.visible, max)) > 1;

/** Erguido além do palco, o conteúdo já rola por trás do header: continua onde está. */
const fitStage = (visible: number, fromStage: number, stage: number): number =>
  visible > fromStage ? visible : Math.min(visible, stage);

/**
 * Até onde a roda e o teclado podem descer a ficha: a altura em que ela abre ou, se ela já estava mais abaixo, ali.
 * `null`: nada a segura (gesto que não veio de cima). O dedo não passa por aqui: a inércia dele é decidida ao soltar
 * (`coastPlan`).
 */
export function coastFloor({
  start,
  lifted,
  initial,
}: {
  start: number;
  /** A altura ao apertar a tecla; a roda não tem (`Infinity`). */
  lifted: number | null;
  initial: number;
}): number | null {
  if (lifted === null || start <= initial + 1) return null;
  return Math.max(CARD_MIN_VISIBLE, Math.min(initial, lifted));
}

/** O próximo passo da roda passaria do limite: para nele já, sem afundar e voltar (medido: a roda não passa). */
export const coastLands = ({ visible, previous, floor }: { visible: number; previous: number; floor: number }): boolean =>
  visible + Math.min(0, visible - previous) < floor;

/** A altura depois de o conteúdo ou o palco mudar. */
export function nextHeight(h: CardHeight, { stage, initial, max }: CardLimits): number {
  if (h.beforePick !== null) return Math.min(max, compactVisible(h.visible, stage));
  if (!h.moved) return initial;
  return Math.min(max, fitStage(h.visible, h.stage, stage));
}

/** A altura a devolver depois da escolha, com o palco mudando no meio dela. */
export const refitBeforePick = (h: CardHeight, stage: number): number | null =>
  h.beforePick === null ? null : fitStage(h.beforePick, h.stage, stage);

/** A altura quando a escolha no mapa termina. */
export function afterPick(h: CardHeight, { stage, initial, max }: CardLimits): number {
  if (h.beforePick === null) return h.visible;
  return h.moved ? Math.min(max, fitStage(h.beforePick, h.stage, stage)) : initial;
}

/** Quanto do pé do mapa o cartão cobre, com o círculo que vaza. */
export const cardCover = (visible: number, stage: number, cardWidth: number): number =>
  Math.min(visible, Math.round(stage * COVER_STAGE_RATIO)) + headOverhang(cardWidth);

/**
 * O nick fica ao lado da metade de baixo do círculo: para ele acabar logo abaixo do header com o círculo
 * inteiro escondido, o círculo sobe isto a mais, do momento em que encosta no header até o cartão chegar lá.
 * Um cartão que acaba antes do header nunca o esconde inteiro: o círculo fica como está.
 */
export function headTuck(visible: number, { stage, max }: { stage: number; max: number }, cardWidth: number): number {
  if (max < stage) return 0;
  const size = headCircleSize(cardWidth);
  const rise = size * CIRCLE_RISE;
  const progress = Math.min(1, Math.max(0, (visible - (stage - rise)) / rise));
  return progress * size * (1 - CIRCLE_RISE + CIRCLE_SHADOW);
}

/** O menor deslocamento da rolagem que põe à vista um elemento (posições no conteúdo rolado). */
export function nearestScroll(
  view: { top: number; height: number; paddingBottom: number },
  element: { top: number; bottom: number },
): number {
  const seen = view.height - view.paddingBottom;
  if (element.top < view.top || element.bottom - element.top > seen) return element.top;
  return element.bottom > view.top + seen ? element.bottom - seen : view.top;
}

/** O gesto da roda que começou no cartão segue dele quando o cartão sai de baixo do ponteiro, por um tempo. */
export function createWheelBurst() {
  let lastOnCard = -Infinity;
  let last = -Infinity;
  let speed = 0;
  return {
    onCard(time: number, delta: number) {
      lastOnCard = last = time;
      speed = Math.abs(delta);
    },
    /** A volta fora do cartão é do mesmo gesto? Uma que não é o encerra. */
    follows(time: number, delta: number): boolean {
      const age = time - lastOnCard;
      const sped = age > WHEEL_PUSH_MS && Math.abs(delta) > speed;
      if (time - last > WHEEL_GAP_MS || age > WHEEL_BURST_MS || sped) {
        last = -Infinity;
        return false;
      }
      last = time;
      speed = Math.abs(delta);
      return true;
    },
  };
}
