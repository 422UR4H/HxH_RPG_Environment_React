/*
 * As alturas do que se arrasta por cima do mapa (o cartão da ação e a ficha), em px visíveis acima do rodapé.
 * O `useCardSheet` mede e rola; a conta mora aqui. O espaçador que vem antes do cartão tem a altura do palco
 * (na ficha, a de tudo que há entre o header e o rodapé), então a altura visível É o `scrollTop` da zona.
 */
import { MOTION_CLOSE_MS, MOTION_OPEN_MS } from "../../styles/motion";
import { CIRCLE_RISE, CIRCLE_SHADOW, headCircleSize, headOverhang } from "./matchHeadGeometry";

/** Altura do rodapé do mestre e referência do arraste das duas folhas (no jogador, a linha do centro do envio). */
export const RAIL_BAR_HEIGHT = 56;
/** A barra do jogador inclui os 10 px acima da linha do envio, mesmo sem o recorte. */
export const PLAYER_RAIL_HEIGHT = RAIL_BAR_HEIGHT + 10;
/** Abaixo disto o cartão arrastado recolhe. */
export const CARD_MIN_VISIBLE = 96;
/**
 * O cartão solto com o dedo descendo a esta velocidade (px/ms) ou mais fecha já, continuando do dedo: arremessá-lo para
 * baixo é querer fechá-lo, e a inércia lenta se arrastava até o mínimo antes de fechar (o "para um pouco e só depois
 * fecha"). Mais devagar, ou subindo, a inércia é do navegador. Maior = pede um arremesso mais forte.
 */
export const CARD_FLING_CLOSE_SPEED = 0.5;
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
  /**
   * A velocidade (px/ms, 0 parado) com que o gesto descia: a continuação parte dela e some ainda andando
   * (`closeGlideAt`). Sem ela, a curva de sempre.
   */
  velocity?: number,
): number {
  if (kind === "close" && continuing && velocity !== undefined) return closeGlideAt(from, to, elapsed, velocity);
  const duration = kind === "open" ? SHEET_OPEN_MS : SHEET_CLOSE_MS;
  if (elapsed >= duration) return to;
  if (elapsed <= 0) return from;
  const t = elapsed / duration;
  const eased = kind === "open" || continuing ? 1 - (1 - t) ** 3 : t ** 3;
  return from + (to - from) * eased;
}

/**
 * A velocidade mínima (px/ms) com que a ficha ou o cartão some no fim de um fechar que continua o gesto: devagar, a
 * descida acelera até ela; nunca se arrasta até sumir (o "para um instante e só então fecha"). Maior = fecha mais rápido.
 */
export const SHEET_CLOSE_EXIT_SPEED = 1;
/** Do que o gesto tinha, quanto a descida ainda tem ao sumir: freia como a inércia, mas sai de vista andando. */
const CLOSE_EXIT_KEEP = 0.7;

/**
 * O fechar que continua um gesto: parte da velocidade dele e muda por igual (aceleração constante) até sumir a
 * `max(70% dela, SHEET_CLOSE_EXIT_SPEED)`. Sem tranco no começo e sem rabo parado no fim.
 */
function closeGlideAt(from: number, to: number, elapsed: number, velocity: number): number {
  const distance = Math.abs(from - to);
  const { start, duration } = closeGlide(distance, velocity);
  if (elapsed >= duration || distance === 0) return to;
  if (elapsed <= 0) return from;
  const u = elapsed / duration;
  const s = (start * duration) / distance;
  return from + (to - from) * (s * u + (1 - s) * u ** 2);
}

function closeGlide(distance: number, velocity: number) {
  const start = Math.max(0, velocity);
  const exit = Math.max(start * CLOSE_EXIT_KEEP, SHEET_CLOSE_EXIT_SPEED);
  return { start, exit, duration: (2 * distance) / (start + exit) };
}

/**
 * A velocidade (px/ms) do fechar que continua um gesto, `elapsed` ms depois de partir de `from` a `velocity`: a descida
 * que recomeça mais abaixo parte dela, não da do gesto (que podia ser 0).
 */
export function closeSpeedAt(from: number, to: number, elapsed: number, velocity: number): number {
  const { start, exit, duration } = closeGlide(Math.abs(from - to), velocity);
  if (!(duration > 0)) return exit;
  return start + (exit - start) * Math.min(1, Math.max(0, elapsed / duration));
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

/**
 * O deslize mais longo do ímã da altura inicial (ms): a ficha parada ou lenta na faixa vai até a linha nesse tempo.
 * Mais rápido que isto, quem manda é a velocidade do gesto. Ajuste fino: maior = mais lento.
 */
export const SHEET_GLIDE_MAX_MS = 450;

/**
 * Quanto leva para parar em `distance` px partindo a `velocity` px/ms, freando por igual (a física da inércia), no
 * máximo `SHEET_GLIDE_MAX_MS`: devagar ou parada, a ficha vai até lá nesse tempo.
 */
export const glideDuration = (distance: number, velocity: number): number =>
  velocity > 0 ? Math.min(SHEET_GLIDE_MAX_MS, (2 * distance) / velocity) : SHEET_GLIDE_MAX_MS;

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

/** Os quadros da inércia que contam na velocidade dela: os dois últimos a 60 Hz (ela freia, então janela curta). */
const COAST_VELOCITY_MS = 34;

/**
 * A velocidade da inércia (px/ms, positiva descendo) pelos quadros dela dos últimos `COAST_VELOCITY_MS`, no mínimo os
 * dois últimos (quadros espaçados não a zeram). `null` com menos de dois: quem pergunta usa a do dedo.
 */
export function coastVelocity(frames: readonly { t: number; top: number }[]): number | null {
  const n = frames.length;
  if (n < 2) return null;
  const last = frames[n - 1];
  const inWindow = frames.find((f) => last.t - f.t <= COAST_VELOCITY_MS) ?? last;
  const first = inWindow === last ? frames[n - 2] : inWindow;
  if (last.t === first.t) return null;
  return (first.top - last.top) / (last.t - first.t);
}

/*
 * Os ímãs da ficha, em px de altura visível (o dono pede ajuste fino por aqui). A inércia do dedo é do navegador; o
 * código só entra quando a ficha chega a uma faixa:
 * - perto da altura inicial (de `SHEET_SNAP_ABOVE` px acima dela até a linha), se a inércia fosse parar até
 *   `SHEET_SNAP_ABOVE` px acima ou até `SHEET_SNAP_BELOW` px abaixo dela: a ficha termina exatamente na inicial;
 * - abaixo de `SHEET_CLOSE_SNAP`, chegando lá descendo: fecha, continuando o movimento. Não há previsão aqui: fechar
 *   sem querer é o pior erro, e uma inércia que pararia acima dele para acima dele.
 */
/** Ímã da altura inicial, por cima: a inércia que pararia até aqui acima dela termina nela. Também é onde o ímã começa. */
export const SHEET_SNAP_ABOVE = 80;
/** Ímã da altura inicial, por baixo: a inércia que passaria dela até isto para nela, sem passar. */
export const SHEET_SNAP_BELOW = 60;
/** Ímã do fechar: solta, a ficha que chega abaixo disto fecha, continuando o movimento (nunca menor que `CARD_MIN_VISIBLE`). */
export const SHEET_CLOSE_SNAP = 160;
/**
 * Abaixo disto (px/ms) a ficha está parada para o ímã da altura inicial: soltar sem movimento (ou um toque) a deixa onde
 * está. É a velocidade mínima de uma inércia no Android (50 dp/s).
 */
export const SHEET_SNAP_MIN_SPEED = 0.05;

/**
 * O que fazer com a inércia do dedo, no soltar e a cada quadro em que ela anda. A rolagem nativa corre no compositor e
 * o JS só a vê depois, então o código não a segura no caminho (corrigir era puxar de volta o que já tinha passado):
 * - `close`: a ficha está abaixo de `SHEET_CLOSE_SNAP` e descendo (a inércia), ou o dedo a soltou ali vindo de cima:
 *   fecha dali, continuando o movimento.
 * - `settle`: o gesto começou acima da inicial, a ficha entrou na faixa do ímã (até `SHEET_SNAP_ABOVE` acima dela)
 *   ainda andando (`SHEET_SNAP_MIN_SPEED`) e a inércia pararia na faixa: ela para de vez e a ficha desliza até parar exatamente na inicial. Só se frear até a
 *   linha não for mais brusco que a inércia (passaria da linha no máximo o que ainda falta até ela).
 * - `native`: o resto, inclusive a inércia que vai bem além da inicial: para onde parar.
 */
export type CoastAction = "native" | "settle" | "close";

export function coastAction({
  start,
  top,
  velocity,
  initial,
  going,
}: {
  /** A altura em que o dedo tocou. */
  start: number;
  /** A altura agora. */
  top: number;
  /** px/ms, positiva descendo. */
  velocity: number;
  initial: number;
  /**
   * O último movimento visto: no soltar, o do dedo; num quadro da inércia, o da ficha. Quem desceu a ficha abaixo do ímã
   * do fechar e soltou fecha, mesmo parado; quem a subia de volta, não.
   */
  going?: "down" | "up";
}): CoastAction {
  if (velocity < 0) return "native";
  if (top < SHEET_CLOSE_SNAP) return velocity > 0 || going === "down" ? "close" : "native";
  if (velocity < SHEET_SNAP_MIN_SPEED || start <= initial + 1 || top < initial || top > initial + SHEET_SNAP_ABOVE) {
    return "native";
  }
  const toLine = top - initial;
  const overshoot = initial - (top - flingDistance(velocity));
  return overshoot <= Math.min(SHEET_SNAP_BELOW, toLine) ? "settle" : "native";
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
 * `null`: nada a segura (gesto que não veio de cima). O dedo não passa por aqui: a inércia dele é regida pelos ímãs
 * (`coastAction`).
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
