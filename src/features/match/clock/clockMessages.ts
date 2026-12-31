import type { ChangeMapPayload, ChangeScenePayload, StatusEffect } from "../combat/combatMessages";

// Formatos do relógio da história no fio (camelCase, tempos ingênuos). Fonte: contrato do
// relógio e internal/app/game/clock.go no backend.

export type LimitReason = "start" | "turn" | "scene" | "roundMode" | "round";
export type PauseReason = "manual" | "map" | "roundMode" | "scene" | "masterLeft" | "end" | "restart" | "dying" | "awaitingMaster";
export type ClockChangeKind =
  | "start" | "adjust" | "set" | "play" | "pause" | "round" | "scene" | "end" | "limit";

export type ClockState = {
  /** `null` até o mestre definir a hora inicial. */
  storyAt: string | null;
  running: boolean;
  limitAt: string | null;
  limitReason: LimitReason | "";
  /** Contador monotônico do servidor: o cliente descarta o que chega com seq menor. */
  seq: number;
};

export type ClockChange = {
  kind: ClockChangeKind;
  from?: string;
  to?: string;
  deltaSeconds?: number;
  reason?: PauseReason;
  /** Tempo real que durou o play, vindo do servidor (só no `pause`). */
  elapsedSeconds?: number;
};

export type ClockChangedPayload = { clock: ClockState; change: ClockChange };

export type HiatusEnd = { roundNumber: number; turnId: string; actorId: string; actionKind: string };

export type CombatSummary = {
  sceneId: string;
  countedRounds: number;
  countedSeconds: number;
  activeRoundCounts: boolean;
  minimumStoryAt: string;
  hiatuses: Array<{ before: HiatusEnd; after: HiatusEnd }>;
};

export type MatchEnded = {
  matchId: string;
  /** `null` se a partida acabou sem hora definida. */
  storyAt: string | null;
  /** RFC 3339. */
  gameEndAt: string;
};

export type EndMatchPayload = {
  storyAt: string;
  briefFinalDescription?: string;
  confirmLongSkip?: boolean;
};

export type DyingWarning = { characterIds: string[]; at: string };

type ClockInterval = { from: string; to: string };
type AccountCharacter = { characterId: string; hp: number; maxHp: number };
export type ClockJumpPreview = ClockInterval & {
  previewId: string;
  characters: Array<AccountCharacter & {
    hpLost: number;
    dies: boolean;
    endingEffects: Pick<StatusEffect, "id" | "kind">[];
  }>;
};
export type ClockRewindQuestion = ClockInterval & {
  characters: Array<AccountCharacter & { hpRefund: number; revives: boolean }>;
};

export type ClockAccountMessage =
  | { type: "clock_jump_preview"; payload: ClockJumpPreview }
  | { type: "clock_rewind_question"; payload: ClockRewindQuestion };

export type ClockCommand =
  | { type: "adjust_clock"; payload: { deltaSeconds: number; confirmLongSkip?: boolean } }
  | { type: "set_clock"; payload: { storyAt: string; confirmLongSkip?: boolean } }
  | { type: "change_scene"; payload: ChangeScenePayload }
  | { type: "change_map"; payload: ChangeMapPayload };

export type ClockAnswer = { confirmPreview: string; refundHp?: never } | { refundHp: true; confirmPreview?: never };
