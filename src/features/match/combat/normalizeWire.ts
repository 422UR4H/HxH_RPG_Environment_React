import type { ClockJumpPreview, ClockRewindQuestion } from "../clock/clockMessages";
import type {
  BarsPayload,
  ActionCancelledPayload,
  CloseTurnRefusedPayload,
  CombatServerMessage,
  MatchFullStatePayload,
  QueuedAction,
  ResolutionPayload,
  StatusEffect,
  StatusEffectsUpdatedPayload,
} from "./combatMessages";

type WireStatusEffectsUpdated = Omit<StatusEffectsUpdatedPayload, "statusEffects"> & {
  statusEffects: StatusEffectsUpdatedPayload["statusEffects"] | null;
};

/** status_effects_updated: o Go pode serializar a lista vazia como `null`; `[]` = nenhum status. */
export function normalizeStatusEffectsUpdated(raw: WireStatusEffectsUpdated): StatusEffectsUpdatedPayload {
  return { ...raw, statusEffects: (raw.statusEffects ?? []).map(normalizeStatusEffect) };
}

/**
 * Os ids de ação/reação do mestre (`cancelledActionIds`, `swappedReactionIds`) são omitidos quando
 * não há, mas um `null` vira ausente: o front lê "tem algo a devolver" por `?.length`.
 */
export function normalizeStatusEffect(raw: StatusEffect): StatusEffect {
  const { cancelledActionIds, swappedReactionIds, ...rest } = raw;
  return {
    ...rest,
    ...(cancelledActionIds?.length ? { cancelledActionIds } : {}),
    ...(swappedReactionIds?.length ? { swappedReactionIds } : {}),
  };
}

type WireActionCancelled = Omit<ActionCancelledPayload, "blockedBy"> & {
  blockedBy?: ActionCancelledPayload["blockedBy"] | null;
};

/** action_cancelled: `blockedBy` ausente, `null` ou vazio = nenhum status que o destinatário veja; vira chave ausente. */
export function normalizeActionCancelled(raw: WireActionCancelled): ActionCancelledPayload {
  const { blockedBy, ...rest } = raw;
  return { ...rest, ...(blockedBy?.length ? { blockedBy } : {}) };
}

/**
 * Wire boundary normalizer (R33). Go serializes a nil slice/map as JSON `null`, not `[]`/
 * `{}`, whenever the struct tag lacks `omitempty` — see the field-by-field table in
 * `docs/dev/match/combate-fase-6.md`, section "Normalização do wire (R33)" (post-PR#67
 * fix). combatMessages.ts's types say these
 * fields are always arrays/objects; this file is what makes that true, once, before a
 * combat message reaches the reducer. Everything downstream (GeneralBar, ActionBalances,
 * combatReducer, …) may keep assuming the TS types at face value.
 *
 * Applied in useMatchWs's COMBAT_TYPES branch, to every message this switch touches —
 * so `bars_updated` AND `match_full_state.bars` (which reuses the same Go struct, see
 * message.go's MatchFullStatePayload.Bars comment) both go through `normalizeBars`.
 */

/** `BarsPayload` as it actually arrives on the wire: nil-able array/map fields as `null`. */
type WireBarsCharacter = Omit<
  BarsPayload["characters"][number],
  | "actionCarry" | "moveCarry"
  | "actionSpeeds" | "moveSpeeds"
  | "pendingActionSpeeds" | "pendingMoveSpeeds" | "deferredActionSpeeds" | "deferredMoveSpeeds"
> & {
  // Carry ausente = servidor antigo: cai para o saldo.
  actionCarry?: number;
  moveCarry?: number;
  actionSpeeds: number[] | null;
  moveSpeeds: number[] | null;
  // omitempty no Go e escondidos do jogador: chegam ausentes (ou null).
  pendingActionSpeeds?: number[] | null;
  pendingMoveSpeeds?: number[] | null;
  deferredActionSpeeds?: number[] | null;
  deferredMoveSpeeds?: number[] | null;
};

type WireBars = {
  seq: number;
  prices: BarsPayload["prices"] | null;
  provisionalPrices?: BarsPayload["provisionalPrices"] | null;
  characters: WireBarsCharacter[] | null;
  order: Array<Omit<BarsPayload["order"][number], "bars"> & { bars: string[] | null }> | null;
  roundTurns?: number;
};

/**
 * bars_updated / match_full_state.bars. Go's BarsUpdatedPayload (message.go ~L420):
 * `Prices map[string]int`, `Characters []CharacterBarsPayload`, `Order []BarSlotPayload` —
 * sem `omitempty` (o `append([]int(nil), speeds...)` de room.go devolve nil num round vazio,
 * por isso as velocidades abertas também são normalizadas). Já os campos que só o mestre
 * recebe — `provisionalPrices` e as velocidades pendentes/adiadas — SÃO omitidos para o
 * jogador (`omitempty`), então chegam ausentes e viram `{}`/`[]` aqui. `BarSlotPayload.Bars`
 * não tem `omitempty`; é normalizado por defesa, embora o único construtor (room.go) sempre
 * o crie não-nulo.
 */
export function normalizeBars(raw: WireBars): BarsPayload {
  return {
    seq: raw.seq,
    prices: raw.prices ?? {},
    provisionalPrices: raw.provisionalPrices ?? {},
    characters: (raw.characters ?? []).map((c) => ({
      ...c,
      actionCarry: c.actionCarry ?? c.actionBalance,
      moveCarry: c.moveCarry ?? c.moveBalance,
      actionSpeeds: c.actionSpeeds ?? [],
      moveSpeeds: c.moveSpeeds ?? [],
      pendingActionSpeeds: c.pendingActionSpeeds ?? [],
      pendingMoveSpeeds: c.pendingMoveSpeeds ?? [],
      deferredActionSpeeds: c.deferredActionSpeeds ?? [],
      deferredMoveSpeeds: c.deferredMoveSpeeds ?? [],
    })),
    order: (raw.order ?? []).map((o) => ({ ...o, bars: (o.bars ?? []) as BarsPayload["order"][number]["bars"] })),
    ...(raw.roundTurns !== undefined ? { roundTurns: raw.roundTurns } : {}),
  };
}

type WireResolutionAction = Omit<NonNullable<ResolutionPayload["action"]>, "diceRolled"> & {
  diceRolled: number[] | null;
};

type WireResolution = Omit<ResolutionPayload, "targets" | "action"> & {
  targets: ResolutionPayload["targets"] | null;
  action?: WireResolutionAction | null;
};

/**
 * resolution_updated (and match_full_state.resolution, same Go struct). Go's
 * ResolutionUpdatedPayload.Targets ([]CharacterResultPayload, `json:"targets"`) lacks
 * `omitempty`; newResolutionUpdatedPayload always seeds it `[]CharacterResultPayload{}`
 * today, but the tag makes no promise a future call site has to honor — normalized
 * defensively, per R33. Action.DiceRolled ([]int, `json:"diceRolled"`) also lacks
 * `omitempty` and IS reachable nil (res.ActionResult.DiceRolled with no rolls).
 *
 * PendingReactions (`json:"pendingReactions,omitempty"`) is NOT touched here: omitempty
 * means Go omits the key entirely instead of emitting `null`, which is exactly what
 * combatMessages.ts's optional `pendingReactions?:` already expects.
 */
export function normalizeResolution(raw: WireResolution): ResolutionPayload {
  return {
    ...raw,
    targets: raw.targets ?? [],
    action: raw.action ? { ...raw.action, diceRolled: raw.action.diceRolled ?? [] } : undefined,
  };
}

type WireCloseTurnRefused = Omit<CloseTurnRefusedPayload, "pendingReactions"> & {
  pendingReactions: CloseTurnRefusedPayload["pendingReactions"] | null;
};

/**
 * close_turn_refused. Unlike resolution_updated's PendingReactions, this one's Go tag is
 * `json:"pendingReactions"` — NO omitempty — so it is genuinely nil-able JSON `null`, even
 * though room.go's only call site currently gates on `len(result.Refused) > 0` before
 * building it.
 */
export function normalizeCloseTurnRefused(raw: WireCloseTurnRefused): CloseTurnRefusedPayload {
  return { ...raw, pendingReactions: raw.pendingReactions ?? [] };
}

type WireQueuedAction = Omit<QueuedAction, "bars"> & { bars: QueuedAction["bars"] | null };

/**
 * action_queued, and every item of match_full_state.queue (same Go struct,
 * ActionQueuedPayload, reused whole per message.go's comment on MatchFullStatePayload.Queue).
 * `Bars []string` lacks `omitempty`; normalized defensively (both known constructors
 * `make` it non-nil today).
 *
 * `action` (`actionwire.Action`, T13/B1) needs no normalization here: every slice inside it
 * (`TargetID`, `Skills`, `RollAttempts.Primary/Secondary`) has `omitempty` in the Go struct,
 * and every nilable sub-object (`Move`, `Attack`, …) is a pointer with `omitempty` too — none
 * of them can come back as JSON `null`, only absent. It passes through byte-identical.
 */
export function normalizeQueuedAction(raw: WireQueuedAction): QueuedAction {
  return { ...raw, bars: raw.bars ?? [] };
}

type WireMatchFullState = Omit<MatchFullStatePayload, "bars" | "resolution" | "queue" | "ownQueue"> & {
  bars: WireBars;
  resolution?: WireResolution | null;
  queue?: WireQueuedAction[] | null;
  ownQueue?: MatchFullStatePayload["ownQueue"] | null;
  statusEffects?: MatchFullStatePayload["statusEffects"] | null;
};

/**
 * match_full_state. `Queue []ActionQueuedPayload `json:"queue,omitempty"`` already matches
 * combatMessages.ts's optional `queue?:` — never `null`, only absent — so it is passed
 * through unchanged except for mapping each item through `normalizeQueuedAction`.
 *
 * `ownQueue` (B12) is `*[]OwnQueuedActionPayload` with `omitempty`: absent for the master,
 * `[]` or a list for everyone else — never `null` by contract. A `null` anyway is read as
 * ABSENT, not as `[]`: `[]` means "the server has nothing of yours" and would drop every
 * declared action; with no list the reducer just skips the reconciliation.
 */
export function normalizeMatchFullState(raw: WireMatchFullState): MatchFullStatePayload {
  return {
    ...raw,
    bars: normalizeBars(raw.bars),
    resolution: raw.resolution ? normalizeResolution(raw.resolution) : undefined,
    queue: raw.queue ? raw.queue.map(normalizeQueuedAction) : undefined,
    ownQueue: raw.ownQueue ?? undefined,
    statusEffects: raw.statusEffects
      ? Object.fromEntries(Object.entries(raw.statusEffects).map(([id, list]) => [id, (list ?? []).map(normalizeStatusEffect)]))
      : undefined,
  };
}

/**
 * Single entry point: normalizes one raw server message before it reaches
 * `onCombatMessage`/the reducer. Message types with no nil-able slice/map in
 * combatMessages.ts (turn_opened, character_hp_changed, scene_changed, …) pass through
 * unchanged.
 */
export function normalizeCombatMessage(msg: { type: string; payload: unknown }): CombatServerMessage {
  switch (msg.type) {
    case "clock_jump_preview": {
      const payload = msg.payload as ClockJumpPreview;
      const characters = (payload.characters ?? []).map((c) => ({ ...c, endingEffects: c.endingEffects ?? [] }));
      return { type: msg.type, payload: { ...payload, characters } };
    }
    case "clock_rewind_question": {
      const payload = msg.payload as ClockRewindQuestion;
      return { type: msg.type, payload: { ...payload, characters: payload.characters ?? [] } };
    }
    case "bars_updated":
      return { type: "bars_updated", payload: normalizeBars(msg.payload as WireBars) };
    case "match_full_state":
      return { type: "match_full_state", payload: normalizeMatchFullState(msg.payload as WireMatchFullState) };
    case "resolution_updated":
      return { type: "resolution_updated", payload: normalizeResolution(msg.payload as WireResolution) };
    case "close_turn_refused":
      return { type: "close_turn_refused", payload: normalizeCloseTurnRefused(msg.payload as WireCloseTurnRefused) };
    case "action_queued":
      return { type: "action_queued", payload: normalizeQueuedAction(msg.payload as WireQueuedAction) };
    case "action_cancelled":
      return { type: "action_cancelled", payload: normalizeActionCancelled(msg.payload as WireActionCancelled) };
    case "status_effects_updated":
      return {
        type: "status_effects_updated",
        payload: normalizeStatusEffectsUpdated(msg.payload as WireStatusEffectsUpdated),
      };
    default:
      return msg as CombatServerMessage;
  }
}
