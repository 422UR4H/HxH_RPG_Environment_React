// 1:1 com `System_X_System/docs/dev/api/match-history.md`. A resposta já vem
// projetada por leitor — não filtre no cliente.
import type { SkillSubject } from "../features/match/skills/skillSubjects";
import type { PauseReason } from "../features/match/clock/clockMessages";
import type { ResolutionPayload, RoundMode, SceneCategory, StatusEffect } from "../features/match/combat/combatMessages";

export type RollCheck = {
  skillName: string;
  skillValue: number;
  attempts: { primary: number[]; extra?: number[] };
  result: number;
};

/**
 * `actionwire.Move` (match-combat-ws.md `action_queued`; mesmo formato em match-history.md).
 * `category` sempre viaja; o resto é omitido (não `null`) quando o nível/fog corta —
 * `from`/`position` ausentes quando a fog esconde a casa (ou o ator não tinha peça),
 * `speed`/`charge`/`finalSpeed` ausentes em `Declaration`.
 */
export type HistoryMove = {
  category: string;
  from?: [number, number, number];
  position?: [number, number, number];
  speed?: RollCheck;
  charge?: RollCheck;
  finalSpeed?: number;
  /** Movimento empilhado (2026-11-06 D3): `actionId` do movimento anterior da cadeia; ausente se não empilhado. */
  stackedOn?: string;
};

export type HistoryAction = {
  uuid: string;
  actorId: string;
  targetId?: string[];
  reactionKind: string;
  reactToId?: string;
  systemBias?: number;
  skills?: Array<{ skillName: string; rollCheck: RollCheck }>;
  speed?: { bar: number; rollCheck: RollCheck };
  move?: HistoryMove;
  attack?: { weapon?: string; hit?: RollCheck; damage?: RollCheck; relativeVelocity?: number };
  defense?: unknown;
  dodge?: { rollCheck: RollCheck };
  repel?: unknown;
  interact?: { kind: string };
  feint?: RollCheck;
  trigger?: Record<string, never>;
  /** Só numa reação cobrada; só para mestre e dono (o servidor já projeta). */
  consumedActionIds?: string[];
};

/**
 * O resolution do REST não tem `turnId` — a identidade do turno já é `HistoryTurn.uuid`;
 * `turnId` só existe em `ResolutionPayload` porque o WS não tem outro jeito de amarrar a
 * mensagem ao turno (ver `TurnResolutionResponse` em `get_match_history.go:180-206`).
 */
export type HistoryResolution = Omit<ResolutionPayload, "turnId">;

type Triple = [number, number, number];

/** Peça: `from` ausente num `placePiece`; `to` ausente num `removePiece` — e num arrasto que
 * este leitor só viu a peça sair (a projeção corta o destino). */
export type MasterActionPieceContent = { characterId: string; pieceId: string; from?: Triple; to?: Triple };
/** Parede: só as que de fato mudaram (um `wallInteract` traz sempre uma). */
export type MasterActionWallContent = { wallIds: string[]; interact: string };

type MasterActionBase = {
  uuid: string;
  /** O turno aberto quando foi aplicada; ausente fora de turno. */
  turnId?: string;
  happenedAt: string;
};

/** `turns[].masterActions[]` e `events[].masterAction` — já projetada para quem lê. */
export type HistoryMasterAction = MasterActionBase & (
  | { kind: "movePiece" | "placePiece" | "removePiece"; content: MasterActionPieceContent }
  | { kind: "wallInteract" | "revealWall"; content: MasterActionWallContent }
  /** O payload do `enqueue_master_action` como o mestre o mandou. */
  | { kind: "turnNote"; content: { targetIds?: string[] } & Record<string, unknown> }
);

/**
 * Uma mudança de efeito de status no histórico (`rounds[].events[].statusEffect` e `turns[].statusEffects[]`).
 * `statusEffect` é o efeito como ficou (numa remoção, como era); `visibility` e `public` só vão ao mestre.
 */
export type HistoryStatusEvent = {
  /** Do evento, não do efeito. */
  uuid: string;
  change: "applied" | "edited" | "removed";
  characterId: string;
  /** O turno aberto no instante; ausente fora de turno. */
  turnId?: string;
  /** A causa (ação ou reação do turno); ausente = o turno ou o round como um todo. */
  actionId?: string;
  /** Cobrança que causou a mudança, fora de turno. */
  tickId?: string;
  /** RFC3339Nano, instante real. */
  happenedAt: string;
  statusEffect: StatusEffect;
  /** Só do mestre: `true` quando uma revelação do próprio efeito cobre este evento. */
  revealed?: boolean;
};

/** Campos lidos dos testes automáticos. O mestre recebe outcome e CD em objeto, o jogador números. */
export type HistoryAutomaticTest = {
  id: string;
  characterId: string;
  subject: SkillSubject;
  state: "rolled";
  producer: "system";
  origin: "automatic";
  display: "afterRoll";
  cause: "round" | "clock" | "realTime" | "hit" | "skillTest";
  turnId?: string;
  batchId?: string;
  against?: string;
  noDifficulty?: boolean;
  passed?: boolean;
  leftover?: number;
  total?: number;
  outcome?: { total: number };
  difficulty?: number | { value: number };
};

export type HistoryStatusTick = {
  cause: "round" | "clock" | "realTime";
  from: string;
  to: string;
  characters: { characterId: string; hpLost: number; died: boolean }[];
  tests: HistoryAutomaticTest[];
  refundedAt?: string;
};

/** `rounds[].events[]`: o que aconteceu no round sem ser turno, em ordem de tempo. */
export type HistoryRoundEvent =
  | { uuid: string; kind: "statusTick"; createdAt: string; statusTick: HistoryStatusTick }
  | { uuid: string; kind: "clockStarted"; createdAt: string; payload: { at: string } }
  | { uuid: string; kind: "mapEntered"; createdAt: string; payload: { mapUuid: string; name: string; storyAt?: string } }
  | { uuid: string; kind: "clockAdjusted"; createdAt: string; payload: { from: string; to: string; deltaSeconds: number } }
  | { uuid: string; kind: "clockRealTime"; createdAt: string; payload: { from: string; to: string; elapsedSeconds: number; reason?: PauseReason } }
  | { uuid: string; kind: "roundModeChanged"; createdAt: string; payload: { from: RoundMode; to: RoundMode } }
  | { uuid: string; kind: "masterAction"; createdAt: string; masterAction: HistoryMasterAction }
  /**
   * `action` só vem para o mestre e o dono do personagem; para os outros a chave não existe.
   * `byStatus` (true) vem quando um status ou a morte tirou a ação da fila; `blockedBy` são os tipos (todos
   * para o mestre, só os que o dono via no instante; omitido quando vazio). Cancelamento comum não traz
   * nenhum dos dois, e linhas antigas também não.
   */
  | { uuid: string; kind: "actionCancelled"; createdAt: string; actorId: string; action?: HistoryAction; byStatus?: boolean; blockedBy?: string[] }
  /** Mudança de status fora de turno (`createdAt` = `happenedAt` do evento). */
  | { uuid: string; kind: "statusEffect"; createdAt: string; statusEffect: HistoryStatusEvent };

export type HistoryTurn = {
  uuid: string;
  createdAt: string;
  finishedAt?: string;
  /** Hora da história em que o turno ocorreu. */
  storyAt?: string;
  action: HistoryAction;
  reactions?: HistoryAction[];
  resolution?: HistoryResolution;
  /** Sempre lista. As master actions aplicadas com este turno aberto. */
  masterActions: HistoryMasterAction[];
  /** Mudanças de status feitas com este turno aberto, em ordem de `happenedAt` (o serviço garante a lista). */
  statusEffects: HistoryStatusEvent[];
  automaticTests: HistoryAutomaticTest[];
  /**
   * Só do mestre: os efeitos Escondido que ainda escondem algo deste turno de alguém (omitido
   * quando vazio). Cada id pede um "revelar".
   */
  concealedBy?: string[];
};

export type HistoryRound = {
  uuid: string;
  /** O ÚLTIMO regime do round; por onde passou está em `events`. */
  mode: RoundMode;
  createdAt: string;
  finishedAt?: string;
  turns: HistoryTurn[];
  /** Rodada contada / drenada pelo relógio da história. */
  counted?: boolean;
  drained?: boolean;
  /** Sempre lista. */
  events: HistoryRoundEvent[];
};

export type HistoryScene = {
  uuid: string;
  category: SceneCategory;
  briefDesc: string;
  briefFinalDescription?: string;
  storyStartedAt?: string;
  storyFinishedAt?: string;
  createdAt: string;
  finishedAt?: string;
  rounds: HistoryRound[];
};

/** `id` do personagem → nome e avatar (`avatarUrl` omitido quando não tem). */
export type HistoryCharacters = Record<string, { nickName: string; avatarUrl?: string }>;

export type MatchHistory = {
  scenes: HistoryScene[];
  /** Os personagens que a árvore deste leitor cita. O serviço garante o objeto (`{}` se ausente). */
  characters: HistoryCharacters;
};
