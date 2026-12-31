import type { SkillSubject } from "../skills/skillSubjects";
import type { HistoryAction } from "../../../types/matchHistory";
import type { ClockAccountMessage, ClockChangedPayload, ClockState, DyingWarning, CombatSummary, MatchEnded } from "../clock/clockMessages";

export type Bar = "action" | "move";
export type RoundMode = "Free" | "Race";
export type MoveCategory = "Dash" | "Shift";
export type SceneCategory = "battle" | "roleplay";

export type ScenePayload = {
  sceneId: string;
  category: SceneCategory;
  briefInitialDescription: string;
};

/** `change_scene` (c→s). `category` minúscula, validada no servidor (contrato). */
export type ChangeScenePayload = {
  category: SceneCategory;
  briefInitialDescription: string;
  /** Ao sair de combate: descrição final da cena que termina. */
  briefFinalDescription?: string;
  /** Hora da história para a nova cena. */
  storyAt?: string;
  confirmLongSkip?: boolean;
};

export type ChangeMapPayload = Partial<ChangeScenePayload> & {
  mapUuid: string;
  expectedRevision: number;
};

export type PendingMovesPayload = {
  mapRevision: number;
  moves: Array<{
    actionId: string;
    actorId: string;
    category: MoveCategory;
    from?: [number, number, number];
    position?: [number, number, number];
  }>;
};

export type BarsPayload = {
  seq: number;
  /** Uma barra que ainda não precificou está AUSENTE do mapa. */
  prices: Partial<Record<Bar, number>>;
  /** Preço provisório (só mestre, round disputado sem ação aberta). Normalizado para `{}` quando ausente. */
  provisionalPrices: Partial<Record<Bar, number>>;
  characters: Array<{
    characterId: string;
    /** Saldo que a barra carrega para a próxima rodada (público). */
    actionCarry: number;
    moveCarry: number;
    actionBalance: number;
    moveBalance: number;
    actionSpeeds: number[];
    moveSpeeds: number[];
    /** Só o mestre vê as pendentes/adiadas; para o jogador chegam como `[]`. */
    pendingActionSpeeds: number[];
    pendingMoveSpeeds: number[];
    deferredActionSpeeds: number[];
    deferredMoveSpeeds: number[];
  }>;
  /** Ordem projetada, maior `key` primeiro. Não identifica ação nenhuma. */
  order: Array<{ actorId: string; bars: Bar[]; key: number }>;
  /** Turnos abertos na rodada atual. 0 = nada aconteceu: a rodada não se encerra. Ausente = servidor antigo. */
  roundTurns?: number;
};

/**
 * `action_queued`/`match_full_state.queue` (contrato, B1). `action` reusa o formato do
 * histórico (`actionwire.Full` — nunca projetado, a superfície já é master-only) e vem
 * SEMPRE presente no wire (`actionwire.Action` não é ponteiro, sem `omitempty`); opcional
 * aqui só para um servidor antigo que ainda não manda o campo.
 */
export type QueuedActionDetail = HistoryAction;

/**
 * `conditions`: o que o mestre editou nela ainda na fila (`edit_action` com o `actionId` dela),
 * no formato de `resolution.conditions` (ausente sem nenhuma). `damageSkill` só vem com ataque
 * (sempre "Force"; leitura apenas — serve para saber que há ataque). Um `action_queued` de um `actionId` já conhecido substitui a entrada.
 */
export type QueuedAction = {
  actionId: string;
  actorId: string;
  bars: Bar[];
  action?: QueuedActionDetail;
  conditions?: ConditionEntry[];
  damageSkill?: string;
  /** Só o mestre: o retrato dos avisos de status do instante em que a ação entrou na fila (contrato §6). Ausente = nenhum. */
  statusNotes?: StatusNote[];
};

/**
 * Um aviso de status numa ação da fila. `domain`: domínio inutilizado (Lesionado) que a ação usa;
 * `conduct`/`irresistible`: conduta imposta (Compelido). Retrato do momento — não é reenviado.
 */
export type StatusNote = {
  kind: StatusEffectKind;
  domain?: "attack" | "defense" | "movement" | "dodge";
  conduct?: string;
  irresistible?: boolean;
};

/** `actionId` liga action_enqueued → action_queued → turn_opened (B1). */
export type TurnOpenedPayload = {
  turnId: string;
  actorId: string;
  actionId: string;
  /** Sempre "" hoje. NÃO ramifique por ele. */
  actionType: string;
  /**
   * B2: a declaração, projetada por destinatário (Full para o mestre, Opened para o dono do
   * ator, cortada para o resto). Opcional só para um servidor anterior a B2.
   */
  action?: HistoryAction;
};

/**
 * `default` é a reação padrão: esquiva por reflexo e defesa padrão, passivas. O servidor a senta
 * para todo alvo de um ataque quando o turno abre; o que o alvo mandar a substitui.
 */
export type ReactionKind = "nothing" | "default" | "dodge" | "closedDodge" | "escape" | "escapeGuard" | "closedEscape" | "repel";

/** `attach_reaction` (c→s). Payload mínimo do contrato — o servidor deriva as perícias. */
export type AttachReactionPayload = {
  actorId: string;
  reactToId: string;
  reactionKind: ReactionKind;
  dodge?: Record<string, never>;
  move?: { category: MoveCategory; position: [number, number, number] };
  repel?: { weapon?: string };
};

/** `reaction_attached` (s→c): a quem reagiu e ao mestre. `consumedActionIds` sempre lista. */
export type ReactionAttachedPayload = { turnId: string; reactionId: string; actorId: string; consumedActionIds: string[] };

/** `reaction_opened` (s→c): a reação cortada para quem recebe (Full/Opened, `move` pelo fog). */
export type ReactionOpenedPayload = { turnId: string; reactionId: string; reaction?: HistoryAction };

/** `match_full_state.ownReactions[]`. `reactionKind` é o verdadeiro. */
export type OwnReactionPayload = { reactionId: string; actorId: string; reactionKind: ReactionKind; opened: boolean; consumedActionIds: string[] };

/**
 * `reaction_restored` (s→c): a reação que um status tinha trocado voltou (`remove_status_effect` com
 * `restoreCancelledActions`). Não é `reaction_attached`: não casa com envio pendente. `replacedReactionId`
 * só no mestre.
 */
export type ReactionRestoredPayload = {
  turnId: string;
  reactionId: string;
  actorId: string;
  reactionKind: string;
  consumedActionIds: string[];
  replacedReactionId?: string;
};

/**
 * `action_restored` (s→c): uma ação cancelada por status voltou, com o mesmo `actionId`. `action` é a
 * ação como o destinatário a vê (mestre: Full; dono: Declaration). `beforeActionId` ausente = fim da fila.
 */
export type ActionRestoredPayload = { actionId: string; action: unknown; beforeActionId?: string };

export type TurnClosedPayload = { turnId: string };
export type RoundClosedPayload = { roundMode: RoundMode };
export type RoundModeChangedPayload = { mode: RoundMode };
export type ActionEnqueuedPayload = { actionId: string };
/** `action_cancelled`: só o mestre e quem pediu recebem — a fila é secreta. */
export type ActionCancelledPayload = {
  actionId: string;
  /**
   * Só quando um status derrubou a ação: os tipos (valores do fio, ex. `"stunned"`) que a recusaram. O mestre
   * recebe todos; o dono, só os que vê. Ausente no `cancel_action` de quem declarou — e nos movimentos
   * empilhados que caem em cascata sem status.
   */
  blockedBy?: StatusEffectKind[];
  /**
   * `true` quando um status (ou a morte) tirou a ação da fila — também quando o `blockedBy` do dono não vem
   * (ele não vê o status). Ausente no `cancel_action`.
   */
  byStatus?: boolean;
};
/** `cancel_action`: só ação ainda na fila; a autorização é por ação (cada um cancela o que declarou). */
export type CancelActionPayload = { actionId: string };
export type VitalResource = "hp" | "sp" | "aura";
export type CharacterVitals = Partial<Record<VitalResource, { current: number; max: number; min?: number }>>;

export type AdjustStatusBarPayload = {
  characterId: string;
  resource: VitalResource;
  operation: "add" | "subtract" | "set";
  value: number;
  expectedCurrent: number;
  requestId?: string;
};

export type VitalsUpdatedPayload = {
  characterId: string;
  vitals: CharacterVitals;
  requestId?: string;
};

export type HpChangedPayload = {
  characterId: string;
  hp: number;
  maxHp: number;
  /** Variação do HP com o sinal natural (HP de agora − HP de antes): negativo = perdeu, positivo = ganhou. */
  hpChange: number;
};

export type PendingReaction = {
  reactionId: string;
  actorId: string;
  kind: string;
  /** A ordem em que foi anexada neste turno (1 = a primeira), contando as já abertas. */
  arrival?: number;
  /** A chave: o resultado da velocidade de ação da reação. Ausente quando não rola (esquiva, nada). */
  speed?: number;
  /** A Desvantagem que o próprio sistema pôs nas velocidades (-1: trocou a ação da fila). Ausente = nenhuma. */
  systemBias?: number;
  /** A reação padrão que o servidor sentou para um alvo que ainda não respondeu. Ausente = ele respondeu. */
  seated?: boolean;
};

/**
 * O que o turno fez a uma parede (`resolution.walls`). Ataque: o dano depois da resistência e a
 * parede como o FECHAMENTO a deixará (o golpe cai no fechamento). Interação: a parede como a
 * abertura a deixou; `failure` quando nada mudou.
 */
export type WallTurnResult = {
  wallId: string;
  kind: "attack" | "interact";
  effectiveDamage: number;
  /** `hp`/`maxHp`/`destroyed`/`open`: só ao vivo — o histórico (REST) guarda o desfecho, não a parede. */
  hp?: number;
  maxHp?: number;
  destroyed?: boolean;
  open?: boolean;
  failure?: "locked" | "noRoll" | "notApplicable";
};

export type ReactionResult = {
  kind: string;
  total: number;
  reactionId: string;
  /** Só num aparo. snake_case: valor de enum do domínio. */
  rung?: "great_success" | "success" | "near_miss" | "failure";
  margin: number;
  difference: number;
  stopsAttack: boolean;
  /** Como `PendingReaction.systemBias`: Desvantagem do sistema nas velocidades da reação. */
  systemBias?: number;
  /**
   * O mestre deu a palavra a ela. Uma não aberta entra no cálculo do mesmo jeito, depois das
   * abertas. Ausente só num servidor anterior ao campo (lá só as abertas vinham aqui).
   */
  opened?: boolean;
};

export type Payout = {
  amount: number;
  bias: number;
  applies: string;
  source: string;
  againstKind: string;
  againstId: string;
  expiresAt: string;
  /** Texto para humano. Não parseie. */
  reason: string;
};

/** Falta do MOTOR ao calcular — não é erro da operação. Master-only. */
export type ResolutionError = { subject: string; kind: string; detail: string };

/**
 * O veredito de uma fuga (`escape`, `escapeGuard`, `closedEscape`) — ausente fora delas.
 * `escaped` = `movePassed` E `dodgePassed`, os dois contra o acerto do atacante.
 */
export type EscapeVerdict = {
  escaped: boolean;
  movePassed: boolean;
  dodgePassed: boolean;
  /** Falhou e o mestre não escolheu onde a peça cai: no fechamento ela fica onde está. */
  awaitsMaster: boolean;
  /** Onde o mestre pôs a peça (`[col, row, z]`; hex `[q, r, z]`). Só enquanto a fuga falha e há escolha. */
  landing?: [number, number, number];
};

export type ResolutionTarget = {
  targetId: string;
  avoided: boolean;
  /** Um aparo anterior na corrente já tinha parado o golpe ao chegar a este alvo (omitido quando false). */
  attackStopped?: boolean;
  defended: boolean;
  dodgeTotal: number;
  defenseTotal: number;
  rawDamage: number;
  defenseApplied: number;
  projectedDamage: number;
  /** O acerto crítico dobrou o dano final deste alvo; ausente quando false. */
  criticalDamage?: boolean;
  /** Só o mestre: com este dano o HP ficaria abaixo do mínimo da barra (prévia); ausente quando false. */
  dies?: boolean;
  reaction?: ReactionResult;
  payouts?: Payout[];
  escape?: EscapeVerdict;
};

/** As rolagens que `edit_action.conditions[].field` nomeia (contrato). */
export type ConditionField = "speed" | "hit" | "damage" | "dodge" | "defense" | "repel" | "feint" | "moveSpeed";

/** A condição do mestre numa rolagem: viés nos dados (−1/0/+1), ajuste no total, motivo. */
export type RollCondition = { bias: number; modifier: number; description?: string };

/**
 * Uma condição EM VIGOR no turno aberto (`resolution.conditions`, só o mestre). `actionId` é
 * sempre o ID real — o da ação do turno também. `field` e `skillName` são alternativos.
 */
export type ConditionEntry = { actionId: string; field?: ConditionField; skillName?: string } & RollCondition;

/** Uma entrada de `edit_action.conditions`. Zerada (só `field`) = volta a "sem condição". */
export type ConditionEdit = { field: ConditionField; bias?: number; modifier?: number; description?: string };

export type ResolutionPayload = {
  turnId: string;
  isSettled: boolean;
  action?: {
    skillName: string;
    skillValue: number;
    diceRolled: number[];
    total: number;
    isCritical: boolean;
    isCriticalFailure: boolean;
    margin?: number;
  };
  targets: ResolutionTarget[];
  pendingReactions?: PendingReaction[];
  errors?: ResolutionError[];
  /**
   * A perícia que mede o dano (sempre "Force"; só leitura, o mestre não a troca). Presente SÓ
   * quando a ação tem ataque — é assim que o painel sabe que há acerto e dano para editar.
   */
  damageSkill?: string;
  /** As condições do mestre em vigor. Só o mestre, só com o turno aberto; ausente = nada editado. */
  conditions?: ConditionEntry[];
  /** O que o turno fez a cada parede que mirou. Ausente sem parede. */
  walls?: WallTurnResult[];
};

export type CloseTurnRefusedPayload = {
  turnId: string;
  pendingReactions: PendingReaction[];
};

/**
 * `match_full_state.ownQueue` (contrato, B12). O espelho de `queue` para quem NÃO é o
 * mestre: a mesma ação ainda pendente, cortada em `actionwire.Declaration` — só o que o
 * dono declarou (arma, alvos, `move.category`/`from`/`position`, nomes de perícia), sem
 * dado, total ou velocidade. O movimento já está projetado no tabuleiro vigente.
 */
export type OwnQueuedAction = { actionId: string; action: Partial<HistoryAction> };

/** Os tipos de efeito de status (contrato §3). */
export type StatusEffectKind = "paralyzed" | "stupefied" | "stunned" | "unconscious" | "restrained" | "injured"
  | "slowed" | "sense" | "weakened" | "bleeding" | "burning" | "freezing" | "poisoned" | "asphyxiating"
  | "prone" | "airborne" | "openGuard" | "compelled" | "controlled" | "hidden" | "dead";
export type SenseKind = "vision" | "hearing" | "smell" | "tact" | "taste";
export type Aptitude = "physical" | "mental" | "spiritual";
export type StatusVisibility = { mode: "default" | "public" | "owner" | "players"; playerIds?: string[] };
/** O que o cliente manda em `visibility` (apply/edit): `default` volta ao padrão do tipo. */
export type StatusVisibilityInput = { mode: "default" | "public" | "owner" } | { mode: "players"; playerIds: string[] };
export type StatusEffectParams = {
  domains?: Array<"attack" | "defense" | "movement" | "dodge">; points?: number;
  injuries?: Partial<Record<"attack" | "defense" | "movement" | "dodge", "hurt" | "disabled">>;
  injuryLevels?: Partial<Record<"attack" | "defense" | "movement" | "dodge", number>>;
  penalty?: number; level?: "impaired" | "nullified"; disadvantage?: number;
  exit?: "cause" | "recovery" | "treatment";
  recoveryTest?: SkillSubject;
  by?: "character" | "thing";
  holderId?: string;
  difficulty?: { value?: number; dice?: number[]; rolled?: number[] };
  difficultyDisplayMode?: "explicit" | "afterRoll" | "hidden";
  intensity?: number;
  reserve?: number;
  cold?: {
    mode: "cold" | "sheltered" | "warmed" | "treated";
    intervalSeconds?: number;
    bar?: number;
    step?: number;
    elapsed?: number;
    descents?: number;
    unconsciousRises?: number;
  };
  faces?: Array<"touch" | "balance" | "preemption">;
  conduct?: string; irresistible?: boolean; controllerId?: string;
};
export type StatusEffect = {
  id: string; kind: StatusEffectKind; sense?: SenseKind; aptitude?: Aptitude;
  params: StatusEffectParams; alias?: string; appliedAt: string;
  /** Projeção do servidor para o único jogador autorizado. */
  onlyYou?: boolean;
  /** Só o mestre recebe as sugestões do Preso. */
  releaseSuggested?: Array<"stunned" | "prone" | "dead" | "movedAway">;
  /** Só o mestre. */ visibility?: StatusVisibility;
  /** Só o mestre: listado para todo jogador. */ public?: boolean;
  /** Só o mestre: a âncora da última mudança ainda pendente no turno aberto (ação ou reação). */
  turnActionId?: string;
  /** Só o mestre: ações da fila que ESTE efeito tirou no turno aberto e que o desfazer ainda pode devolver. */
  cancelledActionIds?: string[];
  /** Só o mestre: reações não abertas que ESTE efeito trocou no turno aberto (idem). */
  swappedReactionIds?: string[];
};

/** `apply_status_effect` (c→s, só o mestre). Sem `actionId`: fora da F4. */
export type ApplyStatusEffectPayload = {
  characterIds: string[];
  kind: StatusEffectKind;
  sense?: SenseKind;
  aptitude?: Aptitude;
  params: StatusEffectParams;
  bringAlong?: { prone: boolean };
  alias?: string;
  visibility?: StatusVisibilityInput;
};
/** `edit_status_effect`: `params` ausente = intocado; presente substitui todos. */
export type EditStatusEffectPayload = {
  statusEffectId: string;
  params?: StatusEffectParams;
  alias?: string;
  visibility?: StatusVisibilityInput;
};
/** `remove_status_effect`: `restoreCancelledActions` devolve ações/reações que o efeito tirou; `hp` só ao tirar o Morto. */
export type RemoveStatusEffectPayload = { statusEffectId: string; restoreCancelledActions?: boolean; hp?: number };
/** `status_effects_updated`: a lista INTEIRA do personagem como este destinatário a vê (`[]` = nenhuma). */
export type StatusEffectsUpdatedPayload = { characterId: string; statusEffects: StatusEffect[] };

export type MatchFullStatePayload = {
  /** Barras privadas da sessão. Mestre e dono da ficha. */
  vitals?: Record<string, CharacterVitals>;
  scene?: ScenePayload;
  /** "" quando não há round ativo. */
  roundMode: RoundMode | "";
  /** O valor base dos dados — o que um teste passivo lê em vez de rolar (11 no 2D10). Ausente sem sessão. */
  passiveValue?: number;
  bars?: BarsPayload;
  /**
   * Ausente em "fechado e nada aberto". `actionId` (B2) é a ação que abriu este turno — é
   * o que permite reconciliar `declared` contra `ownQueue` (B12) quando a ação abriu
   * ENQUANTO o cliente estava fora: ela já não está mais pendente (não aparece em
   * `ownQueue`), mas também não foi perdida.
   */
  openTurn?: { turnId: string; actorId: string; actionId?: string; action?: HistoryAction;
    /** As reações abertas, na ordem em que o mestre as abriu; ausente = nenhuma. */
    reactions?: HistoryAction[];
  };
  /** As reações MINHAS do turno aberto; ausente = nenhuma. */
  ownReactions?: OwnReactionPayload[];
  /** Master-only. */
  resolution?: ResolutionPayload;
  /** Master-only; ausente = fila vazia. */
  queue?: QueuedAction[];
  /**
   * B12. Ausente SÓ para o mestre; para todo mundo mais, SEMPRE presente — `[]` quando
   * nada seu está pendente. Ver "regra de reconciliação (B12)" no contrato.
   */
  ownQueue?: OwnQueuedAction[];
  /** O relógio da história; ausente só antes de a partida ter sessão. */
  clock?: ClockState;
  dyingWarning?: DyingWarning;
  /** `characterId` → lista já projetada para este destinatário; ausente = ninguém tem nada visível. */
  statusEffects?: Record<string, StatusEffect[]>;
};

/**
 * Um item de `npc_cards` (s→c, só jogador): nome e rosto de um NPC que ele percebe. `avatarUrl` é
 * omitido quando a ficha não tem. Só dá nome a um id; não põe o NPC em lista nenhuma.
 */
export type NpcCard = { characterId: string; nickName: string; avatarUrl?: string; masterUuid: string };

export type WsErrorPayload = { code: string; message: string };

export type CombatServerMessage =
  | { type: "pending_moves"; payload: PendingMovesPayload }
  | { type: "match_full_state"; payload: MatchFullStatePayload }
  | { type: "bars_updated"; payload: BarsPayload }
  | { type: "action_enqueued"; payload: ActionEnqueuedPayload }
  | { type: "action_queued"; payload: QueuedAction }
  | { type: "action_cancelled"; payload: ActionCancelledPayload }
  | { type: "turn_opened"; payload: TurnOpenedPayload }
  | { type: "turn_closed"; payload: TurnClosedPayload }
  | { type: "resolution_updated"; payload: ResolutionPayload }
  | { type: "character_vitals_updated"; payload: VitalsUpdatedPayload }
  | { type: "character_hp_changed"; payload: HpChangedPayload }
  | { type: "round_closed"; payload: RoundClosedPayload }
  | { type: "round_mode_changed"; payload: RoundModeChangedPayload }
  | { type: "scene_changed"; payload: ScenePayload }
  | { type: "close_turn_refused"; payload: CloseTurnRefusedPayload }
  | { type: "reaction_attached"; payload: ReactionAttachedPayload }
  | { type: "reaction_opened"; payload: ReactionOpenedPayload }
  | { type: "action_restored"; payload: ActionRestoredPayload }
  | { type: "reaction_restored"; payload: ReactionRestoredPayload }
  | ClockAccountMessage
  | { type: "dying_warning"; payload: DyingWarning }
  | { type: "automatic_tests"; payload: { tests: unknown[] } }
  | { type: "clock_changed"; payload: ClockChangedPayload }
  | { type: "combat_summary"; payload: CombatSummary }
  | { type: "match_ended"; payload: MatchEnded }
  | { type: "status_effects_updated"; payload: StatusEffectsUpdatedPayload };

/** O que o cliente monta para `enqueue_action`. Sem perícia: o hit é derivado pelo servidor. */
export type EnqueueActionPayload = {
  actorId: string;
  targetId?: string[];
  attack?: { weapon?: string };
  move?: {
    category: MoveCategory;
    /** Opcional (R14): sem ela o servidor só não liga a checagem de parede. */
    from?: [number, number, number];
    position: [number, number, number];
  };
  interact?: { kind: string };
};

/**
 * `enqueue_master_action`. Sem `attack` (B9): o servidor o recusa sempre — o mestre ataca
 * por um NPC, com `enqueue_action`. Parede: `interact` com os ids das paredes. Peça (B14):
 * `move` ou `remove` com EXATAMENTE um id, o da ficha (não o da peça) — `move` arrasta quem
 * tem peça e põe quem não tem; a tripla é `[col, row, z]` (hex: `[q, r, z]`).
 */
export type MasterActionPayload =
  | { targetIds: string[]; interact: { kind: string } }
  | { targetIds: [string]; move: { position: [number, number, number] } }
  | { targetIds: [string]; remove: Record<string, never> };

/**
 * `edit_action` (c→s, só o mestre). Toda seção é opcional. `actionId` ausente = a ação
 * própria do turno; senão, o id de uma reação (aberta ou não, a padrão sentada inclusive) ou de
 * uma ação ainda NA FILA — aí só `conditions`, e a resposta é o `action_queued`
 * que a redescreve, não um `resolution_updated`. `conditions` se aplica POR ROLAGEM, e uma
 * entrada zerada (`{ field }`) desfaz a edição daquela rolagem. `escapeLanding` (F14): `actionId` é o da reação de fuga; `position: null` limpa.
 * `skills`/`targetIds` existem no contrato e ficam fora: editar perícias espera a corrente de
 * testes, e alvos não estão no escopo da Fase 8.
 */
export type EditActionPayload = {
  actionId?: string;
  conditions?: ConditionEdit[];
  escapeLanding?: { position: [number, number, number] | null };
};
