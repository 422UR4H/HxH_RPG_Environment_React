import type {
  ActionCancelledPayload, ActionEnqueuedPayload, ActionRestoredPayload, PendingMovesPayload, PendingReaction, ReactionRestoredPayload, BarsPayload, CloseTurnRefusedPayload, HpChangedPayload,
  CharacterVitals, VitalsUpdatedPayload, MatchFullStatePayload, MoveCategory, StatusEffect, StatusEffectKind, StatusEffectsUpdatedPayload, QueuedAction, ReactionAttachedPayload, ReactionKind,
  ReactionOpenedPayload, ResolutionPayload, RoundClosedPayload,
  RoundModeChangedPayload, RoundMode, ScenePayload, TurnClosedPayload, TurnOpenedPayload,
} from "./combatMessages";
import type { ClockChangedPayload, ClockChange, ClockState, CombatSummary, DyingWarning, MatchEnded } from "../clock/clockMessages";
import { combatErrorText, type WsError } from "./combatErrorMessages";
import type { HistoryAction, MatchHistory } from "../../../types/matchHistory";
import type { SlotTriple } from "../../tactical-map/utils/coords";

/**
 * Uma ação que ESTE navegador declarou, do envio até o turno dela fechar. É o que só o dono
 * conhece — o servidor nunca projeta a declaração de um jogador para a mesa — e é daqui que
 * saem a lista "suas ações" e o fantasma do movimento pedido.
 *
 * `id` é local (`local-N`) até o `action_enqueued` devolver o `actionId` de verdade; os acks
 * chegam na ordem dos envios, então o mais antigo ainda `sending` é sempre o do ack.
 */
export type DeclaredAction = {
  id: string;
  actorId: string;
  status: "sending" | "queued" | "open";
  turnId?: string;
  /** Sem destino enquanto não houver peça ou casa válida, mas ainda cobra a barra e empilha. */
  move?: { category: MoveCategory; from?: SlotTriple; to?: SlotTriple };
  attack?: { targets: string[]; weapon?: string };
  /** Interação com parede (menu de parede), não vem do compositor. */
  interact?: { kind: string; targets: string[] };
  /** Envio do compositor: o ack limpa o rascunho do ator. */
  fromComposer: boolean;
  at: number;
};

/**
 * Uma declarada que o `match_full_state` não conhecia (B12). Ainda não é perda: pode ter
 * aberto E fechado enquanto o cliente estava fora — só o histórico buscado depois desta
 * chegada (`detectedAt`, hora local) decide. Ver `resolveLostCandidates`.
 */
export type LostCandidate = DeclaredAction & { detectedAt: number };

/** Uma declarada que o servidor perdeu de verdade — para o aviso. */
export type LostDeclared = DeclaredAction & { draftRestored: boolean };

/** De onde vem o que o servidor ainda tem de MEU: jogador `ownQueue`, mestre `queue`. */
/** A causa de um cancelamento por status: `kinds` pode vir vazio (o dono não vê o status). */
export type CancelCause = { byStatus: true; kinds: string[] };

export type DeclaredSource = "ownQueue" | "queue";

/**
 * Uma reação MINHA no turno aberto (jogador: meus personagens; mestre: meus NPCs). Nasce
 * `sending` no envio, vira `attached` no `reaction_attached` e `opened` quando o mestre dá a
 * palavra. Nada daqui vai para o `localStorage`: o servidor devolve tudo no `match_full_state`.
 */
export type OwnReaction = {
  /** Ausente enquanto `sending` (o id vem no reaction_attached). */
  reactionId?: string;
  actorId: string;
  turnId: string;
  kind: ReactionKind;
  status: "sending" | "attached" | "opened";
  consumedActionIds: string[];
  /** A casa da fuga que ESTA página enviou. O servidor não a devolve: recarregar a perde. */
  to?: SlotTriple;
};

/**
 * Uma ação MINHA que saiu da fila sem eu pedir (um status a derrubou): `declared` é a ação como
 * eu a declarei (para descrevê-la no aviso), `blockedBy` os status que o servidor me mostrou.
 * Fica até a pessoa fechar o aviso (`CANCELLED_OWN_DISMISSED`); não vai para o `localStorage`.
 */
export type CancelledOwnAction = { id: string; declared: DeclaredAction; blockedBy?: StatusEffectKind[] };

export type TableEvent =
  | { kind: "turn_opened"; at: number; receivedAt: number; turnId: string; actorId: string; mine?: DeclaredAction }
  | { kind: "turn_closed"; at: number; receivedAt: number; turnId: string; actorId?: string; resolution?: ResolutionPayload }
  | { kind: "round_closed"; at: number; receivedAt: number; roundMode: RoundMode }
  | { kind: "round_mode_changed"; at: number; receivedAt: number; mode: RoundMode }
  | { kind: "scene_changed"; at: number; receivedAt: number; scene: ScenePayload }
  | { kind: "hp_changed"; at: number; receivedAt: number; characterId: string; hp: number; maxHp: number; hpChange: number };

export type CombatState = {
  scene?: ScenePayload;
  roundMode: RoundMode | "";
  /** `match_full_state.passiveValue`: o valor base dos dados, que o aviso do viés numa passiva nomeia. */
  passiveValue?: number;
  bars: BarsPayload | null;
  openTurn: { turnId: string; actorId: string; actionId?: string; action?: HistoryAction } | null;
  /** A fila secreta — só chega ao mestre. */
  queue: QueuedAction[];
  vitals: Record<string, CharacterVitals>;
  adjustments: Record<string, { requestId: string; pending: boolean; error?: string }>;
  declared: DeclaredAction[];
  /** Saíram de `declared` na reconexão e esperam o histórico para virar perda (ou não). */
  lostCandidates: LostCandidate[];
  /**
   * Declaradas que o servidor perdeu (B12) — só para o aviso e para devolver o rascunho.
   * Nada aqui é reenviado (I7): reenviar rola os dados de novo.
   */
  lostDeclared: LostDeclared[];
  events: TableEvent[];
  pendingCloseTurn: CloseTurnRefusedPayload | null;
  lastError: WsError | null;
  /** Cálculo provisório do turno aberto — master-only, some ao fechar/round_closed/reconexão. */
  openResolution: ResolutionPayload | null;
  /** A linha da fila que o `turn_opened` tirou — a ação em andamento continua na Fila (F7). */
  openQueued: QueuedAction | null;
  /** As reações ABERTAS do turno aberto, na ordem em que o mestre as abriu (já cortadas para mim). */
  openReactions: HistoryAction[];
  /** As MINHAS reações do turno aberto. */
  ownReactions: OwnReaction[];
  /** O turno que acabou de fechar: o `turn_closed` zera `openTurn` antes de o liquidado chegar. */
  closedTurn: { turnId: string; actorId: string; action?: HistoryAction } | null;
  dyingWarning: DyingWarning | null;
  /** O relógio da história: `value` é o último retrato do servidor, `receivedAt` quando chegou (hora local). */
  clock: { value: ClockState | null; receivedAt: number; lastChange: ClockChange | null; changeSeq: number };
  /** Resposta de `get_combat_summary`. */
  combatSummary: CombatSummary | null;
  /** A partida acabou (`match_ended`). */
  matchEnded: MatchEnded | null;
  /** O último turno liquidado — para os balões de resultado. Some no próximo turn_opened. */
  lastSettled: { turnId: string; actorId?: string; action?: HistoryAction; resolution: ResolutionPayload } | null;
  /** `characterId` → efeitos de status como ESTE destinatário os vê. Personagem sem entrada = nada visível. */
  statusEffects: Record<string, StatusEffect[]>;
  /** Conta os `match_full_state` (primeira carga e reconexões): quem observa mudanças do estado troca a base por ele. */
  fullStateSeq: number;
  /** Minhas ações que saíram da fila por um status e ainda esperam o aviso ser fechado. */
  cancelledOwn: CancelledOwnAction[];
  /**
   * Os `cancel_action` que ESTE navegador mandou e o servidor ainda não confirmou, na ordem do
   * envio: o `action_cancelled` de um id aqui é o cancelamento do próprio jogador, que não avisa.
   */
  cancelRequested: string[];
  /**
   * Mestre: `actionId` → a ação como a fila a mostrava no instante do `action_cancelled`. É o que o
   * "Tirar status" usa para dizer, em uma linha, que ação o efeito derrubou (`cancelledActionIds`).
   * Some quando a ação volta (`action_restored`) e no `turn_closed`. Sem entrada (ex.: página
   * recarregada no meio do turno) a tela cai no texto genérico.
   */
  cancelledActions: Record<string, QueuedAction>;
  /**
   * `actionId` → a causa de um cancelamento por status vista ao vivo (`byStatus` e os `blockedBy` do
   * `action_cancelled`). É só uma ponte: o histórico gravado traz a causa, mas a linha REST do turno aberto
   * ainda não existe (ou o refetch não voltou), e a linha "Perdida por …" busca aqui pelo uuid do evento,
   * que é o `actionId`. O REST manda quando traz causa. O último cancelamento vale: `action_restored` e um
   * `action_cancelled` sem `byStatus` apagam a entrada. NÃO limpa no `turn_closed` (a linha sobrevive ao turno).
   */
  cancelCauses: Record<string, CancelCause>;
  /**
   * Mestre: `reactionId` → a última descrição conhecida da reação pendente (ator e tipo), colhida de
   * toda `resolution_updated` não liquidada. Uma reação trocada por status sai das pendentes, então
   * `swappedReactionIds` só se lê aqui. Limpa no `turn_closed` e quando a reação volta.
   */
  knownReactions: Record<string, PendingReaction>;
};

/** A lista vazia dos consumidores: uma referência só, para o `memo` não ver `[]` novo a cada render. */
export const NO_STATUS_EFFECTS: StatusEffect[] = Object.freeze([]) as unknown as StatusEffect[];

/** As listas vazias de `cancelledOwn`/`cancelRequested`: uma referência só, para o `memo` não ver `[]` novo. */
export const NO_CANCELLED_OWN: CancelledOwnAction[] = Object.freeze([]) as unknown as CancelledOwnAction[];
const NO_CANCEL_REQUESTED: string[] = Object.freeze([]) as unknown as string[];

export const initialCombatState: CombatState = {
  roundMode: "",
  bars: null,
  openTurn: null,
  queue: [],
  vitals: {},
  adjustments: {},
  declared: [],
  lostCandidates: [],
  lostDeclared: [],
  events: [],
  pendingCloseTurn: null,
  lastError: null,
  openResolution: null,
  openQueued: null,
  openReactions: [],
  ownReactions: [],
  closedTurn: null,
  lastSettled: null,
  dyingWarning: null,
  clock: { value: null, receivedAt: 0, lastChange: null, changeSeq: 0 },
  combatSummary: null,
  matchEnded: null,
  statusEffects: {},
  fullStateSeq: 0,
  cancelledOwn: NO_CANCELLED_OWN,
  cancelRequested: NO_CANCEL_REQUESTED,
  cancelledActions: {},
  cancelCauses: {},
  knownReactions: {},
};

/** Carimbo de chegada: `at` é a hora do SERVIDOR (envelope), `receivedAt` a local. */
type Stamp = { at?: number; receivedAt?: number };

export type CombatAction =
  | { type: "MAP_CHANGED" }
  | { type: "pending_moves"; payload: PendingMovesPayload }
  | ({ type: "match_full_state"; payload: MatchFullStatePayload; declaredSource?: DeclaredSource } & Stamp)
  | ({ type: "bars_updated"; payload: BarsPayload } & Stamp)
  | ({ type: "action_enqueued"; payload: ActionEnqueuedPayload } & Stamp)
  | ({ type: "action_queued"; payload: QueuedAction } & Stamp)
  | ({ type: "action_cancelled"; payload: ActionCancelledPayload } & Stamp)
  | ({ type: "turn_opened"; payload: TurnOpenedPayload } & Stamp)
  | ({ type: "turn_closed"; payload: TurnClosedPayload } & Stamp)
  | ({ type: "resolution_updated"; payload: ResolutionPayload } & Stamp)
  | { type: "ADJUSTMENT_SENT"; payload: { characterId: string; requestId: string; sent: boolean } }
  | ({ type: "character_vitals_updated"; payload: VitalsUpdatedPayload } & Stamp)
  | ({ type: "character_hp_changed"; payload: HpChangedPayload } & Stamp)
  | ({ type: "round_closed"; payload: RoundClosedPayload } & Stamp)
  | ({ type: "round_mode_changed"; payload: RoundModeChangedPayload } & Stamp)
  | ({ type: "scene_changed"; payload: ScenePayload } & Stamp)
  | ({ type: "dying_warning"; payload: DyingWarning } & Stamp)
  | ({ type: "clock_changed"; payload: ClockChangedPayload } & Stamp)
  | ({ type: "combat_summary"; payload: CombatSummary } & Stamp)
  | ({ type: "match_ended"; payload: MatchEnded } & Stamp)
  | ({ type: "status_effects_updated"; payload: StatusEffectsUpdatedPayload } & Stamp)
  | ({ type: "close_turn_refused"; payload: CloseTurnRefusedPayload } & Stamp)
  | ({ type: "reaction_attached"; payload: ReactionAttachedPayload } & Stamp)
  | ({ type: "reaction_opened"; payload: ReactionOpenedPayload } & Stamp)
  | ({ type: "action_restored"; payload: ActionRestoredPayload; declaredSource?: DeclaredSource } & Stamp)
  | ({ type: "reaction_restored"; payload: ReactionRestoredPayload; declaredSource?: DeclaredSource } & Stamp)
  | { type: "REACTION_SENT"; payload: { actorId: string; turnId: string; kind: ReactionKind; to?: SlotTriple } }
  | { type: "ACTION_SENT"; payload: DeclaredAction }
  | { type: "DECLARED_DISMISSED"; payload: { ids: string[] } }
  | { type: "CANCEL_REQUESTED"; payload: { actionId: string } }
  | { type: "CANCELLED_OWN_DISMISSED"; payload: { id: string } }
  | { type: "LOST_CANDIDATES_RESOLVED"; payload: { ran: string[]; lost: string[]; restored: string[] } }
  | { type: "LOST_DECLARED_DISMISSED" }
  | { type: "WS_ERROR"; payload: WsError }
  | { type: "ERROR_DISMISSED" }
  | { type: "CLOSE_TURN_DIALOG_DISMISSED" };

const MAX_EVENTS = 200;

function push(events: TableEvent[], e: TableEvent): TableEvent[] {
  const next = [...events, e];
  return next.length > MAX_EVENTS ? next.slice(next.length - MAX_EVENTS) : next;
}

function stampOf(action: Stamp): { at: number; receivedAt: number } {
  const receivedAt = action.receivedAt ?? Date.now();
  return { at: action.at ?? receivedAt, receivedAt };
}

/** Só aceita um snapshot de barras mais novo. O contador NUNCA reinicia (contrato). */
function acceptBars(state: CombatState, incoming: BarsPayload | undefined): BarsPayload | null {
  if (!incoming) return state.bars;
  if (state.bars && incoming.seq <= state.bars.seq) return state.bars;
  return incoming;
}

function withoutIndex(list: string[], i: number): string[] {
  const rest = list.filter((_, j) => j !== i);
  return rest.length ? rest : NO_CANCEL_REQUESTED;
}

function oldestSendingIndex(declared: DeclaredAction[]): number {
  return declared.findIndex((d) => d.status === "sending");
}

/**
 * Regra de reconciliação B12 (contrato, `match_full_state`): uma declarada é conhecida pelo
 * servidor se e só se está na fila (`ownQueue` do jogador; `queue` do mestre) ou é a ação do
 * `openTurn`. `ownQueue` ausente é um servidor anterior a B12 — não há como saber, fica tudo
 * como estava. `queue` ausente é fila vazia (contrato).
 */
function reconcileDeclared(
  declared: DeclaredAction[],
  p: MatchFullStatePayload,
  source: DeclaredSource,
  consumed: Set<string>,
): { declared: DeclaredAction[]; lost: DeclaredAction[] } {
  const pendingIds = source === "queue" ? (p.queue ?? []).map((q) => q.actionId) : p.ownQueue?.map((q) => q.actionId);
  if (!pendingIds) return { declared, lost: [] };
  const pending = new Set(pendingIds);
  const openActionId = p.openTurn?.actionId;
  const kept: DeclaredAction[] = [];
  const lost: DeclaredAction[] = [];
  for (const d of declared) {
    // Consumida por uma reação cobrada: não é perda — sai calada (contrato B12).
    if (d.status === "queued" && consumed.has(d.id)) continue;
    if (d.status !== "queued" || pending.has(d.id)) kept.push(d);
    // Abriu enquanto eu estava fora: o `turn_opened` dela se perdeu, mas ela existe.
    else if (openActionId && d.id === openActionId) kept.push({ ...d, status: "open", turnId: p.openTurn!.turnId });
    else lost.push(d);
  }
  return { declared: kept, lost };
}

/** Tira de `cancelledOwn` os avisos cuja ação voltou (`ids`); esvaziada, devolve a lista estável. */
function withoutRestored(list: CancelledOwnAction[], ids: Set<string>): CancelledOwnAction[] {
  if (!list.some((c) => ids.has(c.id))) return list;
  const rest = list.filter((c) => !ids.has(c.id));
  return rest.length ? rest : NO_CANCELLED_OWN;
}

function projectedMove(m: HistoryAction["move"]): DeclaredAction["move"] {
  if (!m) return undefined;
  const category = m.category as MoveCategory;
  return m.position ? { category, from: m.from, to: m.position } : { category };
}

// Na reconexão a fila é a fonte das coordenadas, inclusive em outro navegador.
// A fila do mestre inclui terceiros. Só ownQueue pode completar declarações ausentes.
function reconcileMoves(
  declared: DeclaredAction[],
  payload: MatchFullStatePayload,
  source: DeclaredSource,
  at: number,
): DeclaredAction[] {
  const pending = source === "queue" ? payload.queue : payload.ownQueue;
  if (!pending) return declared;
  const local = new Map(declared.map((d) => [d.id, d]));
  const result = declared.filter((d) => d.status !== "queued");
  for (const { actionId, action } of pending) {
    const d = local.get(actionId);
    if (d) {
      if (d.status === "queued") result.push(action?.move ? { ...d, move: projectedMove(action.move) } : d);
    } else if (source === "ownQueue" && action?.actorId && action.move) {
      result.push({
        id: actionId, actorId: action.actorId, at, status: "queued", fromComposer: false,
        move: projectedMove(action.move),
        ...(action.attack ? { attack: { targets: action.targetId ?? [], weapon: action.attack.weapon } } : {}),
        ...(action.interact ? { interact: { kind: action.interact.kind, targets: action.targetId ?? [] } } : {}),
      });
    }
  }
  return result;
}

export function combatReducer(state: CombatState, action: CombatAction): CombatState {
  switch (action.type) {
    case "MAP_CHANGED":
    case "pending_moves": {
      // Entre o retrato novo e a próxima projeção, a fila continua, sem coordenadas antigas.
      const moves = action.type === "pending_moves"
        ? new Map(action.payload.moves.map((m) => [m.actionId, m]))
        : undefined;
      return {
        ...state,
        declared: state.declared.map((d) => {
          if (d.status === "open" || !d.move) return d;
          if (!moves) return { ...d, move: { category: d.move.category } };
          const projection = moves.get(d.id);
          return projection ? { ...d, move: projectedMove(projection) } : d;
        }),
        queue: state.queue.map((q) => {
          if (!q.action?.move || (moves && !moves.has(q.actionId))) return q;
          const projection = moves?.get(q.actionId);
          const move = { ...q.action.move, from: projection?.from, position: projection?.position };
          return { ...q, action: { ...q.action, move } };
        }),
      };
    }

    case "match_full_state": {
      const p = action.payload;
      const staleClock = p.clock && isStaleClock(state, p.clock);
      const openTurn = p.openTurn ? { ...p.openTurn } : null;
      // Um registro novo é um socket novo: o ack (ou erro) de um envio feito pelo socket
      // anterior nunca vai chegar por este. E um turno "meu" que estava aberto e não é mais
      // o turno aberto fechou enquanto eu estava fora.
      const survivors = state.declared.filter(
        (d) => d.status === "queued" || (d.status === "open" && d.turnId === openTurn?.turnId),
      );
      const { declared: kept, lost } = reconcileDeclared(
        survivors, p, action.declaredSource ?? "ownQueue",
        new Set((p.ownReactions ?? []).flatMap((r) => r.consumedActionIds)),
      );
      const known = new Set([...state.lostCandidates, ...state.lostDeclared].map((d) => d.id));
      const { receivedAt: detectedAt } = stampOf(action);
      const declared = reconcileMoves(kept, p, action.declaredSource ?? "ownQueue", detectedAt);
      return {
        ...state,
        scene: p.scene,
        roundMode: p.roundMode,
        passiveValue: p.passiveValue,
        bars: acceptBars(state, p.bars),
        openTurn,
        queue: p.queue ?? [],
        declared,
        // A ação que voltou a estar entre as declaradas não "saiu da fila" mais: o aviso some.
        cancelledOwn: withoutRestored(state.cancelledOwn, new Set(declared.map((d) => d.id))),
        lostCandidates: [
          ...state.lostCandidates,
          ...lost.filter((d) => !known.has(d.id)).map((d) => ({ ...d, detectedAt })),
        ],
        openResolution: p.resolution && !p.resolution.isSettled ? p.resolution : null,
        // A linha não volta na reconexão: o card em andamento usa o `openTurn`.
        openQueued: null,
        // As reações são as do servidor: a `sending` local some (o botão volta se não chegou).
        openReactions: p.openTurn?.reactions ?? [],
        ownReactions: (p.ownReactions ?? []).map((r) => ({
          reactionId: r.reactionId,
          actorId: r.actorId,
          turnId: p.openTurn?.turnId ?? "",
          kind: r.reactionKind,
          status: r.opened ? ("opened" as const) : ("attached" as const),
          consumedActionIds: r.consumedActionIds,
          // `ownReactions` não traz a casa: numa reconexão sem recarregar vale a que já estava aqui.
          to: state.ownReactions.find((o) => o.reactionId === r.reactionId)?.to,
        })),
        lastSettled: null,
        closedTurn: null,
        vitals: p.vitals ?? {},
        adjustments: {},
        // Reconexão troca o mapa inteiro: personagem ausente = sem status visível.
        statusEffects: p.statusEffects ?? {},
        fullStateSeq: state.fullStateSeq + 1,
        // Socket novo: o ack do `cancel_action` mandado pelo anterior nunca vai chegar por ele.
        cancelRequested: NO_CANCEL_REQUESTED,
        knownReactions: rememberReactions(state.knownReactions, p.resolution),
        dyingWarning: staleClock ? state.dyingWarning : p.dyingWarning ?? null,
        clock: p.clock && !staleClock
          ? { ...state.clock, value: p.clock, receivedAt: stampOf(action).receivedAt }
          : state.clock,
      };
    }

    case "status_effects_updated": {
      const { characterId, statusEffects } = action.payload;
      if (statusEffects.length > 0) {
        return { ...state, statusEffects: { ...state.statusEffects, [characterId]: statusEffects } };
      }
      // Lista vazia apaga a entrada (as outras mantêm a referência).
      const { [characterId]: _gone, ...rest } = state.statusEffects;
      return { ...state, statusEffects: rest };
    }

    // A pausa e o aviso chegam por pistas diferentes. Nenhum depende de o outro já ter chegado.
    case "dying_warning":
      return { ...state, dyingWarning: action.payload };

    case "clock_changed": {
      const { clock, change } = action.payload;
      // O servidor manda o relógio por duas vias sem garantia de ordem: seq menor é velho.
      if (isStaleClock(state, clock)) return state;
      return {
        ...state,
        dyingWarning: ["play", "adjust", "set", "scene"].includes(change.kind) ? null : state.dyingWarning,
        clock: {
          value: clock,
          receivedAt: stampOf(action).receivedAt,
          lastChange: change,
          changeSeq: state.clock.changeSeq + 1,
        },
      };
    }

    case "combat_summary":
      return { ...state, combatSummary: { ...action.payload, hiatuses: action.payload.hiatuses ?? [] } };

    case "match_ended":
      return { ...state, matchEnded: action.payload };

    case "bars_updated":
      return { ...state, bars: acceptBars(state, action.payload) };

    case "ACTION_SENT":
      return { ...state, declared: [...state.declared, action.payload] };

    case "action_enqueued": {
      const i = oldestSendingIndex(state.declared);
      if (i < 0) return state;
      const declared = [...state.declared];
      declared[i] = { ...declared[i], id: action.payload.actionId, status: "queued" };
      return { ...state, declared };
    }

    case "DECLARED_DISMISSED": {
      const ids = new Set(action.payload.ids);
      return { ...state, declared: state.declared.filter((d) => !ids.has(d.id)) };
    }

    case "LOST_CANDIDATES_RESOLVED": {
      const { ran, lost, restored } = action.payload;
      const decided = new Set([...ran, ...lost]);
      const lostIds = new Set(lost);
      const restoredIds = new Set(restored);
      const confirmed = state.lostCandidates
        .filter((d) => lostIds.has(d.id))
        .map(({ detectedAt: _detectedAt, ...d }) => ({ ...d, draftRestored: restoredIds.has(d.id) }));
      return {
        ...state,
        lostCandidates: state.lostCandidates.filter((d) => !decided.has(d.id)),
        lostDeclared: [...state.lostDeclared, ...confirmed],
      };
    }

    case "LOST_DECLARED_DISMISSED":
      return { ...state, lostDeclared: [] };

    case "action_queued": {
      // Um `actionId` já conhecido é a mesma ação redescrita (o mestre a editou na fila):
      // substitui no lugar, para a ordem de inserção — que desempata a fila — não mudar.
      const known = state.queue.some((q) => q.actionId === action.payload.actionId);
      return {
        ...state,
        queue: known
          ? state.queue.map((q) => (q.actionId === action.payload.actionId ? action.payload : q))
          : [...state.queue, action.payload],
      };
    }

    case "action_cancelled": {
      // Sem estado otimista: a linha só some quando o servidor confirma. O fantasma do mapa
      // deriva de `declared`, então sai junto. Id desconhecido (já abriu, já saiu) não muda nada.
      const { actionId, blockedBy, byStatus } = action.payload;
      // A causa é a ponte até o histórico rebuscar (o REST a traz gravada). Sem `byStatus` (um `cancel_action`),
      // o último cancelamento vale: some a causa velha que a mesma id tenha deixado.
      let cancelCauses = state.cancelCauses;
      if (byStatus || (blockedBy && blockedBy.length > 0)) {
        cancelCauses = { ...cancelCauses, [actionId]: { byStatus: true, kinds: blockedBy ?? [] } };
      } else if (actionId in cancelCauses) {
        const { [actionId]: _stale, ...rest } = cancelCauses;
        cancelCauses = rest;
      }
      const own = state.declared.find((d) => d.id === actionId);
      const requested = state.cancelRequested.includes(actionId);
      // Uma ação que esta página não conhece não muda nada: a causa dela, se houver, vem gravada no histórico.
      if (!own && !requested && !state.queue.some((q) => q.actionId === actionId)) return state;
      const wasQueued = state.queue.find((q) => q.actionId === actionId);
      return {
        ...state,
        cancelCauses,
        queue: state.queue.filter((q) => q.actionId !== actionId),
        declared: state.declared.filter((d) => d.id !== actionId),
        // A ação MINHA que um status derrubou avisa; o cancelamento que eu pedi (registrado em
        // `cancelRequested`) só tira o registro.
        cancelledOwn: own && !requested
          ? [...state.cancelledOwn, { id: actionId, declared: own, ...(blockedBy?.length ? { blockedBy } : {}) }]
          : state.cancelledOwn,
        cancelRequested: requested
          ? withoutIndex(state.cancelRequested, state.cancelRequested.indexOf(actionId)) : state.cancelRequested,
        cancelledActions: wasQueued ? { ...state.cancelledActions, [actionId]: wasQueued } : state.cancelledActions,
      };
    }

    case "action_restored": {
      const { actionId, beforeActionId } = action.payload;
      const { [actionId]: _forgotten, ...cancelledActions } = state.cancelledActions;
      // A ação voltou com o mesmo id: a causa do cancelamento anterior já não vale.
      const { [actionId]: _staleCause, ...cancelCauses } = state.cancelCauses;
      const detail = action.payload.action as HistoryAction | undefined;
      if (action.declaredSource === "queue") {
        // Mestre: o `action_queued` que vem logo depois só redescreve (mesma posição).
        const queued: QueuedAction = { actionId, actorId: detail?.actorId ?? "", bars: [], action: detail };
        const queue = state.queue.some((q) => q.actionId === actionId)
          ? state.queue.map((q) => (q.actionId === actionId ? { ...q, ...queued, bars: q.bars } : q))
          : insertBefore(state.queue, queued, beforeActionId, (q) => q.actionId);
        return { ...state, queue, cancelledActions, cancelCauses };
      }
      // Dono: o mestre desfez o cancelamento, então o aviso "saiu da fila" dessa ação não vale mais.
      const cancelledOwn = withoutRestored(state.cancelledOwn, new Set([actionId]));
      // Volta para `declared` como a reconciliação B12 a conheceria (na fila, `queued`).
      if (!detail || state.declared.some((d) => d.id === actionId)) return { ...state, cancelledActions, cancelCauses, cancelledOwn };
      const restored: DeclaredAction = {
        id: actionId,
        actorId: detail.actorId,
        status: "queued",
        fromComposer: false,
        at: stampOf(action).receivedAt,
        move: projectedMove(detail.move),
        ...(detail.attack ? { attack: { targets: detail.targetId ?? [], weapon: detail.attack.weapon } } : {}),
        ...(detail.interact ? { interact: { kind: detail.interact.kind, targets: detail.targetId ?? [] } } : {}),
      };
      return {
        ...state,
        declared: insertBefore(state.declared, restored, beforeActionId, (d) => d.id),
        cancelledActions,
        cancelCauses,
        cancelledOwn,
      };
    }

    case "reaction_restored": {
      const p = action.payload;
      const { [p.reactionId]: _forgotten, ...knownReactions } = state.knownReactions;
      // O mestre (`declaredSource: "queue"`) só registra: a reação é de um jogador ou NPC, não resposta
      // dele, e nunca entra em `ownReactions`. `replacedReactionId` é opcional e não identifica o papel.
      // A fonte do mestre é o `resolution_updated` que vem logo depois.
      if (action.declaredSource === "queue") return { ...state, knownReactions };
      const i = state.ownReactions.findIndex((r) => r.reactionId === p.reactionId);
      const entry: OwnReaction = {
        reactionId: p.reactionId, actorId: p.actorId, turnId: p.turnId, kind: p.reactionKind as ReactionKind,
        status: "attached", consumedActionIds: p.consumedActionIds,
      };
      return {
        ...state,
        knownReactions,
        ownReactions: i < 0 ? [...state.ownReactions, entry] : state.ownReactions,
      };
    }

    case "turn_opened": {
      const { turnId, actorId, actionId } = action.payload;
      const mine = state.declared.find((d) => d.id === actionId);
      return {
        ...state,
        openTurn: action.payload,
        // BF3: a resolução não liquidada pode ter chegado ANTES deste turn_opened (ordem real
        // do servidor em open_next_action) — só sobrevive se for do turno que está abrindo.
        openResolution: state.openResolution?.turnId === turnId ? state.openResolution : null,
        openQueued: state.queue.find((q) => q.actionId === actionId) ?? null,
        declared: state.declared.map((d) =>
          d.id === actionId ? { ...d, status: "open" as const, turnId } : d,
        ),
        queue: state.queue.filter((q) => q.actionId !== actionId),
        openReactions: [],
        ownReactions: [],
        lastSettled: null,
        closedTurn: null,
        events: push(state.events, { kind: "turn_opened", ...stampOf(action), turnId, actorId, mine }),
      };
    }

    case "turn_closed": {
      const { turnId } = action.payload;
      const actorId = state.openTurn?.turnId === turnId ? state.openTurn.actorId : undefined;
      const existing = state.events.some((e) => e.kind === "turn_closed" && e.turnId === turnId);
      return {
        ...state,
        openTurn: state.openTurn?.turnId === turnId ? null : state.openTurn,
        openResolution: state.openResolution?.turnId === turnId ? null : state.openResolution,
        openQueued: state.openTurn?.turnId === turnId ? null : state.openQueued,
        // O liquidado chega depois e precisa de quem agiu e do que declarou.
        closedTurn: state.openTurn?.turnId === turnId
          ? { turnId, actorId: state.openTurn.actorId, action: state.openTurn.action }
          : state.closedTurn,
        openReactions: [],
        ownReactions: [],
        pendingCloseTurn: null,
        cancelledActions: {},
        knownReactions: {},
        declared: state.declared.filter((d) => d.turnId !== turnId),
        events: existing
          ? state.events.map((e) =>
              e.kind === "turn_closed" && e.turnId === turnId && !e.actorId ? { ...e, actorId } : e,
            )
          : push(state.events, { kind: "turn_closed", ...stampOf(action), turnId, actorId }),
      };
    }

    case "resolution_updated": {
      // A resolução do turno aberto é o cálculo provisório do mestre — guardada à parte até
      // liquidar. Só a LIQUIDADA vira linha de histórico; o histórico conta o que aconteceu.
      if (!action.payload.isSettled) {
        // BF3: no servidor, resolution_updated(isSettled=false) chega ANTES do turn_opened
        // correspondente — quando ainda não há turno aberto, guarda do mesmo jeito; o
        // turn_opened descarta se o turnId não bater com o turno que está abrindo.
        if (state.openTurn != null && state.openTurn.turnId !== action.payload.turnId) return state;
        // Só o mestre recebe: a reação do NPC que saiu das pendentes sem abrir foi trocada (um
        // efeito de status), e a casa dela não vale mais.
        const pending = new Set((action.payload.pendingReactions ?? []).map((r) => r.reactionId));
        return {
          ...state,
          openResolution: action.payload,
          knownReactions: rememberReactions(state.knownReactions, action.payload),
          ownReactions: withoutEscapeSquare(
            state.ownReactions, (r) => r.status === "attached" && !!r.reactionId && !pending.has(r.reactionId),
          ),
        };
      }
      const turnId = action.payload.turnId;
      const closedTurn = state.closedTurn?.turnId === turnId ? state.closedTurn : undefined;
      const openTurn = state.openTurn?.turnId === turnId ? state.openTurn : undefined;
      const lastSettled = {
        turnId,
        actorId: closedTurn?.actorId ?? openTurn?.actorId,
        action: closedTurn?.action ?? openTurn?.action,
        resolution: action.payload,
      };
      const idx = state.events.findIndex((e) => e.kind === "turn_closed" && e.turnId === turnId);
      if (idx >= 0) {
        const events = [...state.events];
        events[idx] = { ...(events[idx] as Extract<TableEvent, { kind: "turn_closed" }>), resolution: action.payload };
        return { ...state, events, lastSettled };
      }
      // Chegou antes do turn_closed — a ordem entre os dois não é promessa (contrato).
      const actorId = state.openTurn?.turnId === turnId ? state.openTurn.actorId : undefined;
      return {
        ...state,
        lastSettled,
        events: push(state.events, {
          kind: "turn_closed", ...stampOf(action), turnId, actorId, resolution: action.payload,
        }),
      };
    }

    case "ADJUSTMENT_SENT": {
      const { characterId, requestId, sent } = action.payload;
      const adjustment = { requestId, pending: sent, error: sent ? undefined : "Sem conexão. Tente novamente." };
      return { ...state, adjustments: { ...state.adjustments, [characterId]: adjustment } };
    }

    case "character_vitals_updated": {
      const { characterId, vitals, requestId } = action.payload;
      let adjustments = state.adjustments;
      if (requestId && adjustments[characterId]?.requestId === requestId) {
        adjustments = { ...adjustments };
        delete adjustments[characterId];
      }
      return { ...state, vitals: { ...state.vitals, [characterId]: vitals }, adjustments };
    }

    case "character_hp_changed": {
      const p = action.payload;
      return {
        ...state,
        vitals: {
          ...state.vitals,
          [p.characterId]: {
            ...state.vitals[p.characterId],
            hp: { ...state.vitals[p.characterId]?.hp, current: p.hp, max: p.maxHp },
          },
        },
        events: push(state.events, {
          kind: "hp_changed", ...stampOf(action), characterId: p.characterId,
          hp: p.hp, maxHp: p.maxHp, hpChange: p.hpChange,
        }),
      };
    }

    // O fim do round e a troca de cena não mexem na fila (`settleBars`/`ChangeScene` no
    // servidor): uma ação declarada que ainda não abriu continua valendo no round seguinte,
    // e o fantasma dela continua no mapa.
    case "round_closed":
      return {
        ...state,
        openTurn: null,
        openResolution: null,
        openQueued: null,
        openReactions: [],
        ownReactions: [],
        events: push(state.events, { kind: "round_closed", ...stampOf(action), roundMode: action.payload.roundMode }),
      };

    case "round_mode_changed":
      return {
        ...state,
        roundMode: action.payload.mode,
        events: push(state.events, { kind: "round_mode_changed", ...stampOf(action), mode: action.payload.mode }),
      };

    case "scene_changed":
      return {
        ...state,
        scene: action.payload,
        dyingWarning: null,
        // A cena nova abre um round novo, sempre no regime livre (o servidor faz o mesmo).
        roundMode: "Free",
        openReactions: [],
        ownReactions: [],
        lastSettled: null,
        events: push(state.events, { kind: "scene_changed", ...stampOf(action), scene: action.payload }),
      };

    case "REACTION_SENT":
      return {
        ...state,
        ownReactions: [...state.ownReactions, { ...action.payload, status: "sending", consumedActionIds: [] }],
      };

    case "reaction_attached": {
      const p = action.payload;
      const consumed = new Set(p.consumedActionIds);
      const i = state.ownReactions.findIndex((r) => r.status === "sending" && r.actorId === p.actorId);
      // Sem nenhuma `sending` (o mestre recebendo a reação de um jogador) não cria entrada.
      const ownReactions =
        i < 0
          ? state.ownReactions
          : state.ownReactions.map((r, j) =>
              j === i
                ? { ...r, reactionId: p.reactionId, status: "attached" as const, consumedActionIds: p.consumedActionIds }
                : r,
            );
      return {
        ...state,
        // Outra reação do mesmo personagem (mandada de outra aba) tomou o lugar: a casa antiga cai.
        ownReactions: withoutEscapeSquare(
          ownReactions, (r) => r.actorId === p.actorId && !!r.reactionId && r.reactionId !== p.reactionId,
        ),
        // Consumida não é perdida (contrato): sai calada, sem aviso e sem devolver rascunho.
        declared: state.declared.filter((d) => !consumed.has(d.id)),
        queue: state.queue.filter((q) => !consumed.has(q.actionId)),
      };
    }

    case "reaction_opened": {
      const { reactionId, reaction } = action.payload;
      const known = state.openReactions.some((r) => r.uuid === reactionId);
      return {
        ...state,
        openReactions: reaction && !known ? [...state.openReactions, reaction] : state.openReactions,
        ownReactions: state.ownReactions.map((r) =>
          r.reactionId === reactionId ? { ...r, status: "opened" as const } : r,
        ),
      };
    }

    case "close_turn_refused":
      return { ...state, pendingCloseTurn: action.payload };

    case "CLOSE_TURN_DIALOG_DISMISSED":
      return { ...state, pendingCloseTurn: null };

    case "CANCEL_REQUESTED":
      return state.cancelRequested.includes(action.payload.actionId)
        ? state
        : { ...state, cancelRequested: [...state.cancelRequested, action.payload.actionId] };

    case "CANCELLED_OWN_DISMISSED": {
      if (!state.cancelledOwn.some((c) => c.id === action.payload.id)) return state;
      const rest = state.cancelledOwn.filter((c) => c.id !== action.payload.id);
      return { ...state, cancelledOwn: rest.length ? rest : NO_CANCELLED_OWN };
    }

    case "WS_ERROR": {
      const { requestId, sentType, code, message } = action.payload;
      if (sentType === "adjust_status_bar" && requestId) {
        const id = Object.keys(state.adjustments).find((key) => state.adjustments[key].requestId === requestId);
        if (!id) return state;
        const error = combatErrorText(code, message, sentType);
        return { ...state, adjustments: { ...state.adjustments, [id]: { requestId, pending: false, error } } };
      }
      // Nos comandos sem requestId usamos o último envio do socket. Se foi um enqueue, o envio mais
      // antigo ainda sem ack é o recusado.
      if (action.payload.sentType === "cancel_action") {
        // O `cancel_action` recusado nunca vai virar `action_cancelled`: sai o registro mais antigo.
        return {
          ...state,
          lastError: action.payload,
          cancelRequested: state.cancelRequested.length ? withoutIndex(state.cancelRequested, 0) : state.cancelRequested,
        };
      }
      if (action.payload.sentType === "attach_reaction") {
        // Mesma regra do enqueue: o erro é do envio mais antigo ainda sem ack.
        const i = state.ownReactions.findIndex((r) => r.status === "sending");
        return {
          ...state,
          lastError: action.payload,
          ownReactions: i < 0 ? state.ownReactions : state.ownReactions.filter((_, j) => j !== i),
        };
      }
      if (action.payload.sentType === "enqueue_action") {
        const i = oldestSendingIndex(state.declared);
        if (i >= 0) {
          return {
            ...state,
            lastError: action.payload,
            declared: state.declared.filter((_, j) => j !== i),
          };
        }
      }
      return { ...state, lastError: action.payload };
    }

    case "ERROR_DISMISSED":
      return { ...state, lastError: null };

    default:
      return state;
  }
}

/**
 * Decide as candidatas que um histórico cobre: só as detectadas ATÉ o início do fetch
 * (`fetchStartedAt >= detectedAt`) — um histórico anterior ao `match_full_state` não sabe do
 * que fechou durante a queda. A que aparece no histórico (como ação ou reação de um turno)
 * rodou, e a que consta como `actionCancelled` foi cancelada: ambas saem caladas. A que não aparece foi perdida. `null` = nada a decidir ainda.
 */
export function resolveLostCandidates(
  candidates: LostCandidate[],
  historyData: { history: MatchHistory; fetchStartedAt: number } | undefined,
): { ran: string[]; lost: string[] } | null {
  if (!historyData) return null;
  const covered = candidates.filter((d) => historyData.fetchStartedAt >= d.detectedAt);
  if (covered.length === 0) return null;
  const inHistory = new Set<string>();
  for (const scene of historyData.history.scenes ?? []) {
    for (const round of scene.rounds) {
      for (const turn of round.turns) {
        inHistory.add(turn.action.uuid);
        turn.reactions?.forEach((r) => {
          inHistory.add(r.uuid);
          // Consumida por uma reação cobrada — rodou, de certa forma; não foi perdida (contrato B12).
          r.consumedActionIds?.forEach((id) => inHistory.add(id));
        });
      }
      // Cancelada com confirmação: saída calada, não perda (sem rascunho, sem aviso). O evento
      // só entra no histórico quando o turno aberto fecha; nessa janela ainda pode parecer perdida.
      for (const ev of round.events ?? []) if (ev.kind === "actionCancelled") inHistory.add(ev.uuid);
    }
  }
  return {
    ran: covered.filter((d) => inHistory.has(d.id)).map((d) => d.id),
    lost: covered.filter((d) => !inHistory.has(d.id)).map((d) => d.id),
  };
}

/** Os movimentos pedidos que ainda não aconteceram — o fantasma no mapa. */
export function pendingMoves(declared: DeclaredAction[]): Array<DeclaredAction & { move: NonNullable<DeclaredAction["move"]> }> {
  return declared.filter(
    (d): d is DeclaredAction & { move: NonNullable<DeclaredAction["move"]> } =>
      !!d.move && d.status !== "open",
  );
}

/** As mesmas reações, sem a casa da fuga nas que `drop` escolhe (a mesma lista se nenhuma a tem). */
function withoutEscapeSquare(own: OwnReaction[], drop: (r: OwnReaction) => boolean): OwnReaction[] {
  if (!own.some((r) => r.to && drop(r))) return own;
  return own.map((r) => (r.to && drop(r) ? { ...r, to: undefined } : r));
}

/** `items` com `item` diante do que tem `beforeId` (ou no fim, se ausente/desconhecido). */
function insertBefore<T>(items: T[], item: T, beforeId: string | undefined, idOf: (t: T) => string): T[] {
  const at = beforeId === undefined ? -1 : items.findIndex((t) => idOf(t) === beforeId);
  return at < 0 ? [...items, item] : [...items.slice(0, at), item, ...items.slice(at)];
}

/** Soma as reações pendentes de uma resolução ao que já se sabe (a mesma referência se nada mudou). */
function rememberReactions(known: Record<string, PendingReaction>, res: ResolutionPayload | undefined) {
  if (!res || res.isSettled || !res.pendingReactions?.length) return known;
  return { ...known, ...Object.fromEntries(res.pendingReactions.map((r) => [r.reactionId, r])) };
}

function isStaleClock(state: CombatState, incoming: ClockState): boolean {
  const current = state.clock.value;
  return current !== null && incoming.seq < current.seq;
}
