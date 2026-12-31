import { useCallback, useState } from "react";
import { useLatestCallback } from "../../../hooks/useLatestCallback";
import { colors } from "../../../styles/tokens";
import type { StatusEffect } from "../combat/combatMessages";
import type { CancelledOwnAction, DeclaredAction } from "../combat/combatReducer";
import {
  CAN_ACT_AGAIN_TONE, canActAgainFrom, canActAgainNotice, cancelledNotice, diffStatuses, gainNotice, warmingNotice,
} from "./playerStatus";
import type { TextPart } from "./playerStatus";
import { sortStatuses, statusColor } from "./statusCatalog";

/** Quanto cada aviso fica na tela (R5); `null` = até fechar. */
export const GAIN_NOTICE_MS = 10_000;
export const CAN_ACT_AGAIN_MS = 6_000;
/** No máximo tantos avisos de status/fila ao mesmo tempo (R6). */
export const MAX_STATUS_NOTICES = 4;

export type StatusNotice = {
  /** Estável enquanto o aviso existe; o `dismiss` e a `key` do React usam. */
  key: string;
  parts: TextPart[];
  tone: string;
  strong: boolean;
  /** Os status ganhos, para as etiquetas (vazio nos outros avisos). */
  effects: StatusEffect[];
  durationMs: number | null;
};

/**
 * Um ganho de status de um personagem meu: o que a luz na borda (T5) consome. `seq` cresce a cada ganho,
 * então dois ganhos seguidos da mesma cor ainda reiniciam a luz.
 */
export type StatusGain = { seq: number; characterId: string; effects: StatusEffect[] };

export type PlayerStatusNoticesInput = {
  /** `state.statusEffects`: a referência de um personagem muda a cada `status_effects_updated`. */
  statusEffects: Record<string, StatusEffect[]>;
  /** `state.fullStateSeq`: um `match_full_state` só troca a base (R2). */
  fullStateSeq: number;
  /** `state.cancelledOwn` (T1): ações minhas que um status tirou da fila. */
  cancelledOwn: readonly CancelledOwnAction[];
  /** Os personagens do jogador na partida (R1); com mais de um, o aviso começa pelo nome. */
  characters: readonly { id: string; name: string }[];
  /** Nome só de quem se conhece (participante ou card de NPC); `undefined` = desconhecido, não "Desconhecido". */
  knownNameOf: (id: string) => string | undefined;
  /** A descrição da ação para o meio da frase (a página passa `describeDeclared(d, nameOf, gridKind)`). */
  describeDeclared: (d: DeclaredAction) => string;
  /** Tira a entrada de `state.cancelledOwn` (T1). */
  dismissCancelledOwn: (id: string) => void;
};

export type NoticeModel = {
  effects: Record<string, StatusEffect[]>;
  fullStateSeq: number;
  cancelledRef: readonly CancelledOwnAction[];
  /** Os `id` de `cancelledOwn` que já viraram aviso (não viram de novo enquanto a entrada existir). */
  cancelledSeen: readonly string[];
  items: readonly StatusNotice[];
  nextKey: number;
  gainSeq: number;
  lastGain: StatusGain | null;
};

const NO_ITEMS: readonly StatusNotice[] = Object.freeze([]);
const NO_CANCELLED: readonly CancelledOwnAction[] = Object.freeze([]);
const CANCEL_PREFIX = "cancel:";

export function initialNoticeModel(input: PlayerStatusNoticesInput): NoticeModel {
  return {
    effects: input.statusEffects,
    fullStateSeq: input.fullStateSeq,
    cancelledRef: NO_CANCELLED,
    cancelledSeen: [],
    items: NO_ITEMS,
    nextKey: 1,
    gainSeq: 0,
    lastGain: null,
  };
}

/** A mais antiga das que somem sozinhas sai quando passa do limite (R6). */
function capped(items: readonly StatusNotice[]): readonly StatusNotice[] {
  let list = items;
  while (list.length > MAX_STATUS_NOTICES) {
    const oldest = list.findIndex((n) => n.durationMs !== null);
    if (oldest < 0) break;
    list = list.filter((_, i) => i !== oldest);
  }
  return list;
}

/**
 * Função pura do hook: dado o modelo e a entrada de agora, devolve o modelo seguinte (o mesmo objeto quando
 * nada que importe mudou). Exportada para a luz na borda (T5) e para os testes.
 */
export function advanceNotices(model: NoticeModel, input: PlayerStatusNoticesInput): NoticeModel {
  let next = model;
  let items = model.items;
  let nextKey = model.nextKey;
  // `key` próprio só para o aviso de ação cancelada (a chave é o id da entrada em `cancelledOwn`).
  const append = (n: Omit<StatusNotice, "key">, key?: string) => {
    items = [...items, { ...n, key: key ?? `n${nextKey++}` }];
  };

  if (input.fullStateSeq !== model.fullStateSeq) {
    // Primeira carga ou reconexão: a lista nova é a base, sem aviso e sem luz (R2).
    next = { ...next, effects: input.statusEffects, fullStateSeq: input.fullStateSeq };
  } else if (input.statusEffects !== model.effects) {
    const several = input.characters.length > 1;
    let gainSeq = model.gainSeq;
    let lastGain = model.lastGain;
    for (const c of input.characters) {
      const before = model.effects[c.id];
      const after = input.statusEffects[c.id] ?? [];
      if (before === after) continue;
      const { gained } = diffStatuses(before, after);
      const name = several ? c.name : undefined;
      const cold = before?.find((e) => e.kind === "freezing" && e.params.cold?.mode === "cold");
      const warming = cold && after.find((e) => e.id === cold.id);
      if (warming?.params.cold?.mode && warming.params.cold.mode !== "cold") {
        append({ parts: warmingNotice(name), tone: statusColor(warming), strong: false,
          effects: [warming], durationMs: GAIN_NOTICE_MS });
      }
      if (gained.length > 0) {
        const effects = sortStatuses([...gained]);
        const notice = gainNotice(effects, { characterId: c.id, nameOf: input.knownNameOf, characterName: name });
        append({ parts: notice.parts, tone: notice.tone, strong: notice.strong, effects, durationMs: GAIN_NOTICE_MS });
        lastGain = { seq: ++gainSeq, characterId: c.id, effects };
      }
      const freed = canActAgainFrom(before, after);
      if (freed) {
        append({ parts: canActAgainNotice(freed, name), tone: CAN_ACT_AGAIN_TONE, strong: false, effects: [], durationMs: CAN_ACT_AGAIN_MS });
      }
    }
    next = { ...next, effects: input.statusEffects, gainSeq, lastGain };
  }

  if (input.cancelledOwn !== model.cancelledRef) {
    const seen = new Set(model.cancelledSeen);
    for (const c of input.cancelledOwn) {
      if (seen.has(c.id)) continue;
      const first = c.blockedBy?.[0];
      append(
        {
          parts: cancelledNotice(input.describeDeclared(c.declared), c.blockedBy),
          tone: first ? statusColor({ id: "", kind: first, params: {}, appliedAt: "" }) : colors.feedbackWarningBorder,
          strong: false,
          effects: [],
          durationMs: null,
        },
        `${CANCEL_PREFIX}${c.id}`,
      );
    }
    // A entrada que saiu do estado leva o aviso junto; o conjunto de vistos só guarda as que existem.
    const live = new Set(input.cancelledOwn.map((c) => c.id));
    items = items.filter((n) => !n.key.startsWith(CANCEL_PREFIX) || live.has(n.key.slice(CANCEL_PREFIX.length)));
    next = { ...next, cancelledRef: input.cancelledOwn, cancelledSeen: input.cancelledOwn.map((c) => c.id) };
  }

  if (items !== model.items) next = { ...next, items: capped(items), nextKey };
  return next === model ? model : next;
}

/**
 * Os avisos do jogador sobre os próprios status e ações (F5, R1–R6, R13, R15): ganhos, "Já pode agir" e
 * "Sua ação saiu da fila", na ordem de chegada. O relógio de cada aviso é do `StageNotice`.
 *
 * - `notices`: a lista para a pilha (a mesma referência enquanto nada muda).
 * - `dismiss(key)`: fecha um aviso (e tira a entrada de `cancelledOwn`, se for dele).
 * - `lastGain`: o último ganho de status de um personagem meu (a luz na borda observa `lastGain.seq`).
 */
export function usePlayerStatusNotices(input: PlayerStatusNoticesInput) {
  const [model, setModel] = useState(() => advanceNotices(initialNoticeModel(input), input));
  // Deriva durante o render (sem efeito): o aviso aparece no mesmo quadro em que a lista mudou.
  const current = advanceNotices(model, input);
  if (current !== model) setModel(current);

  const dismissCancelled = useLatestCallback(input.dismissCancelledOwn);
  const dismiss = useCallback(
    (key: string) => {
      if (key.startsWith(CANCEL_PREFIX)) dismissCancelled(key.slice(CANCEL_PREFIX.length));
      setModel((m) => ({ ...m, items: m.items.filter((n) => n.key !== key) }));
    },
    [dismissCancelled],
  );

  return { notices: current.items as StatusNotice[], dismiss, lastGain: current.lastGain };
}
