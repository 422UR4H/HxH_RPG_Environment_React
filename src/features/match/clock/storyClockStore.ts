import { useLayoutEffect, useState, useSyncExternalStore } from "react";
import type { CombatState } from "../combat/combatReducer";
import type { LimitReason } from "./clockMessages";
import { addSeconds } from "./storyTime";

export type ClockPhase = "idle" | "running" | "pulse" | "strongPulse" | "alert";

export type StoryClockView = {
  now: string | null;
  running: boolean;
  limitAt: string | null;
  limitReason: LimitReason | "";
  realElapsedSeconds: number;
  phase: ClockPhase;
  /** Sobe a cada pulso (múltiplo de 10 s); serve de `key` para reiniciar a animação. */
  pulseKey: number;
  /** Sobe a cada múltiplo de 5 min; o aviso de 5 min se prende nele. */
  alertKey: number;
  /** O `changeSeq` do último `clock_changed` de round (0 se o último não foi round): a pílula pisca de leve. */
  roundFlashKey: number;
};

type Clock = CombatState["clock"];
type Options = { escalate: boolean };

const PULSE_EVERY = 10;
const STRONG_EVERY = 60;
/** Tempo real ligado a partir do qual o mestre é alertado (5 min). */
export const ALERT_AT = 300;

type Baseline = { startedAt: number | null; receivedAt: number; changeSeq: number };

/**
 * O relógio da história vivo, fora do estado do React. O tique de 1 s mudava um `useState` da
 * página e re-renderizava a mesa inteira a cada segundo; aqui só quem assina (pílula, painel,
 * aviso de 5 min, diálogo de encerrar — via `useStoryClockView`) re-renderiza. Um store por
 * página: todos leem a mesma hora e a mesma fase.
 */
export type StoryClockStore = {
  subscribe: (listener: () => void) => () => void;
  getSnapshot: () => StoryClockView;
  /** O `state.clock` novo do servidor (a página chama a cada mudança dele). */
  sync: (clock: Clock, opts: Options) => void;
};

function isRunning(clock: Clock): boolean {
  return !!clock.value?.running && clock.value.storyAt !== null;
}

function sameView(a: StoryClockView, b: StoryClockView): boolean {
  return (
    a.now === b.now &&
    a.running === b.running &&
    a.limitAt === b.limitAt &&
    a.limitReason === b.limitReason &&
    a.realElapsedSeconds === b.realElapsedSeconds &&
    a.phase === b.phase &&
    a.pulseKey === b.pulseKey &&
    a.alertKey === b.alertKey &&
    a.roundFlashKey === b.roundFlashKey
  );
}

function computeView(clock: Clock, baseline: Baseline, tick: number, escalate: boolean): StoryClockView {
  const { value, receivedAt, lastChange, changeSeq } = clock;
  const running = isRunning(clock);
  const clockNow = Math.max(tick, receivedAt);
  const now =
    value?.storyAt == null
      ? null
      : running
        ? addSeconds(value.storyAt, Math.floor((clockNow - receivedAt) / 1000))
        : value.storyAt;

  const realElapsedSeconds =
    running && baseline.startedAt !== null
      ? Math.max(0, Math.floor((clockNow - baseline.startedAt) / 1000))
      : 0;

  let phase: ClockPhase = running ? "running" : "idle";
  let pulseKey = 0;
  let alertKey = 0;
  if (running && escalate) {
    const e = realElapsedSeconds;
    pulseKey = Math.floor(e / PULSE_EVERY);
    alertKey = Math.floor(e / ALERT_AT);
    if (e > 0 && e % STRONG_EVERY === 0) phase = "strongPulse";
    else if (e > 0 && e % PULSE_EVERY === 0) phase = "pulse";
    else if (e >= ALERT_AT) phase = "alert";
  }

  return {
    now,
    running,
    limitAt: value?.limitAt ?? null,
    limitReason: value?.limitReason ?? "",
    realElapsedSeconds,
    phase,
    pulseKey,
    alertKey,
    roundFlashKey: lastChange?.kind === "round" ? changeSeq : 0,
  };
}

/**
 * Hora da história ingênua: só passa por storyTime.ts. Para o mestre (`escalate`), as fases de
 * atenção enquanto o tempo real corre. O tique só roda com o relógio correndo e alguém assinando.
 */
export function createStoryClockStore(initial: Clock, initialOpts: Options): StoryClockStore {
  let clock = initial;
  let escalate = initialOpts.escalate;
  // Base do tempo real: reinicia só ao pausar (zera) ou num `play`; um estado cheio ou
  // clock_changed que chega com o relógio já correndo (reconexão) mantém a fase.
  let baseline: Baseline = {
    startedAt: isRunning(initial) ? initial.receivedAt : null,
    receivedAt: initial.receivedAt,
    changeSeq: initial.changeSeq,
  };
  let tick = Date.now();
  let view = computeView(clock, baseline, tick, escalate);
  const listeners = new Set<() => void>();
  let timeout: ReturnType<typeof setTimeout> | null = null;
  // O `receivedAt` a que o tique em curso está alinhado (null: sem tique).
  let alignedTo: number | null = null;
  // O último assinante saiu: o `tick` parou e fica velho até alguém voltar.
  let abandoned = false;

  const refresh = () => {
    const next = computeView(clock, baseline, tick, escalate);
    if (sameView(next, view)) return;
    view = next;
    listeners.forEach((l) => l());
  };

  const stopTimer = () => {
    if (timeout !== null) clearTimeout(timeout);
    timeout = null;
    alignedTo = null;
  };

  // Cada tique reagenda o próximo para o segundo inteiro seguinte de `receivedAt`
  // (sem deriva em partidas longas).
  const schedule = () => {
    const receivedAt = clock.receivedAt;
    alignedTo = receivedAt;
    const offset = (Date.now() - receivedAt) % 1000;
    const delay = offset <= 0 ? 1000 + offset : 1000 - offset;
    timeout = setTimeout(() => {
      tick = Date.now();
      schedule();
      refresh();
    }, delay);
  };

  const updateTimer = () => {
    const wanted = isRunning(clock) && listeners.size > 0;
    if (!wanted) {
      stopTimer();
      return;
    }
    if (alignedTo === clock.receivedAt) return;
    stopTimer();
    schedule();
  };

  return {
    subscribe: (listener) => {
      listeners.add(listener);
      if (abandoned) {
        // Sem ninguém assinando o tique parou: a hora volta a contar de agora.
        abandoned = false;
        tick = Math.max(tick, Date.now());
        // Sem notificar: quem acabou de assinar relê o snapshot logo depois (useSyncExternalStore
        // confere ao assinar) e os outros já não assinavam.
        view = computeView(clock, baseline, tick, escalate);
      }
      updateTimer();
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) abandoned = true;
        updateTimer();
      };
    },
    getSnapshot: () => view,
    sync: (next, opts) => {
      const { receivedAt, lastChange, changeSeq } = next;
      clock = next;
      escalate = opts.escalate;
      if (baseline.receivedAt !== receivedAt || baseline.changeSeq !== changeSeq) {
        const running = isRunning(next);
        let startedAt = baseline.startedAt;
        if (!running) startedAt = null;
        else if (startedAt === null || (lastChange?.kind === "play" && changeSeq !== baseline.changeSeq)) {
          startedAt = receivedAt;
        }
        baseline = { startedAt, receivedAt, changeSeq };
      }
      updateTimer();
      refresh();
    },
  };
}

/**
 * O store do relógio de uma página: identidade estável, alimentado pelo `state.clock`. A
 * página chama isto uma vez e passa o store para os widgets; ela mesma não assina.
 */
export function useStoryClockStore(clock: Clock, opts: Options): StoryClockStore {
  const { escalate } = opts;
  const [store] = useState(() => createStoryClockStore(clock, { escalate }));
  // Layout effect: quem assina re-renderiza com o valor novo antes da pintura.
  useLayoutEffect(() => {
    store.sync(clock, { escalate });
  }, [store, clock, escalate]);
  return store;
}

/**
 * Lê o relógio vivo. Com `selector`, só re-renderiza quando o valor escolhido muda — ele deve
 * devolver um primitivo (um objeto novo a cada chamada re-renderizaria em laço).
 */
export function useStoryClockView(store: StoryClockStore): StoryClockView;
export function useStoryClockView<T>(store: StoryClockStore, selector: (view: StoryClockView) => T): T;
export function useStoryClockView<T>(
  store: StoryClockStore,
  selector?: (view: StoryClockView) => T,
): T | StoryClockView {
  return useSyncExternalStore(store.subscribe, () => {
    const view = store.getSnapshot();
    return selector ? selector(view) : view;
  });
}
