import type {
  Aptitude, EditStatusEffectPayload, SenseKind, StatusEffect, StatusEffectKind, StatusEffectParams,
  StatusVisibilityInput,
} from "../combat/combatMessages";
import type { StatusOwner } from "./statusVisibility";
import type { StatusPickerItem } from "./statusFormCatalog";

export { aliasSuggestions, describeItem, PICKER_GROUPS, PICKER_ITEMS } from "./statusFormCatalog";
export type { StatusPickerGroup, StatusPickerItem } from "./statusFormCatalog";

export type Domain = "attack" | "defense" | "movement" | "dodge";
export type Face = "touch" | "balance" | "preemption";
/** "none" = "Nada" no Lesionado (a parte não entra em `injuries`). */
export type InjuryLevel = "none" | "hurt" | "disabled";
/** As quatro opções de "Quem vê"; a que é padrão do kind vai como `default` (R4). */
export type WhoSees = "everyone" | "ownerAndMaster" | "masterOnly" | "choose";

const DOMAINS: Domain[] = ["attack", "defense", "movement", "dodge"];
const FACES: Face[] = ["touch", "balance", "preemption"];

// Contrato §3: kinds cujo padrão de visibilidade é "público". Os demais são escondidos.
// Antes de incluir freezing, confirme também o corte da barra e dos contadores para terceiros.
// O padrão público habilita a orientação sobre essa projeção em WhoSeesField.
const PUBLIC_KINDS: ReadonlySet<StatusEffectKind> = new Set([
  "stunned", "unconscious", "restrained", "burning", "asphyxiating", "prone", "airborne", "openGuard", "dead",
]);
export const isPublicKind = (kind: StatusEffectKind): boolean => PUBLIC_KINDS.has(kind);
/** A opção de "Quem vê" que é o padrão do kind (leva o selo "padrão"). */
export const defaultWhoSees = (kind: StatusEffectKind): WhoSees => (isPublicKind(kind) ? "everyone" : "ownerAndMaster");

export type StatusFormValues = {
  kind: StatusEffectKind;
  sense?: SenseKind;
  aptitude?: Aptitude;
  alias: string;
  whoSees: WhoSees;
  /** "Vê": ids de PERSONAGEM marcados (a tela de aplicar e a de editar usam a mesma lista). */
  seers: string[];
  /**
   * Só `fromEffect`: ids de USUÁRIO que o servidor devolveu em `playerIds`. A tela de edição os
   * converte em `seers` (os personagens de jogador cujo dono está aqui) ao abrir.
   */
  seerPlayerIds: string[];
  domains: Domain[];
  /** Sem pontos definidos não há recuperação automática. */
  points?: number;
  intensity: number;
  exit: NonNullable<StatusEffectParams["exit"]>;
  recoveryTest: NonNullable<StatusEffectParams["recoveryTest"]>;
  coldMode: NonNullable<StatusEffectParams["cold"]>["mode"];
  coldInterval: number;
  coldBar?: number;
  coldStep: number;
  by: NonNullable<StatusEffectParams["by"]>;
  holderId?: string;
  difficultyMode: "later" | "number" | "dice";
  difficulty: NonNullable<StatusEffectParams["difficulty"]>;
  difficultyDisplayMode: NonNullable<StatusEffectParams["difficultyDisplayMode"]>;
  bringProne: boolean;
  injuryLevels: Record<Domain, number>;
  penalty: number;
  level: "impaired" | "nullified";
  disadvantage: number;
  faces: Face[];
  injuries: Record<Domain, InjuryLevel>;
  conduct: string;
  irresistible: boolean;
  controllerId?: string;
};

export function defaultValues(item: Pick<StatusPickerItem, "kind" | "sense" | "aptitude">): StatusFormValues {
  return {
    kind: item.kind, sense: item.sense, aptitude: item.aptitude,
    alias: "", whoSees: defaultWhoSees(item.kind), seers: [], seerPlayerIds: [],
    domains: [...DOMAINS], points: undefined,
    intensity: item.kind === "freezing" ? 1 : 10,
    coldMode: "cold", coldBar: 0, coldStep: 0, coldInterval: 30,
    by: "thing", difficultyMode: "later", difficulty: {}, difficultyDisplayMode: "afterRoll",
    bringProne: true, injuryLevels: { attack: 1, defense: 1, movement: 1, dodge: 1 },
    exit: "cause", recoveryTest: { skill: "Tenacity" },
    penalty: 0, level: "impaired", disadvantage: 1, faces: [],
    injuries: { attack: "none", defense: "none", movement: "none", dodge: "none" },
    conduct: "", irresistible: false, controllerId: undefined,
  };
}

const ordered = <T extends string>(order: readonly T[], marked: readonly T[]): T[] => order.filter((x) => marked.includes(x));

export function rollsOnServer(v: StatusFormValues): boolean {
  return v.kind === "restrained" && v.by === "thing" && v.difficultyMode === "dice"
    && !!v.difficulty.dice?.length && v.difficulty.value === undefined;
}

export function toParams(v: StatusFormValues, mode: "apply" | "edit" = "apply"): StatusEffectParams {
  switch (v.kind) {
    case "paralyzed": {
      const p: StatusEffectParams = { domains: ordered(DOMAINS, v.domains) };
      if (v.points !== undefined) p.points = v.points;
      return p;
    }
    case "stupefied":
    case "stunned":
      return v.points !== undefined ? { points: v.points } : {};
    case "bleeding": case "burning": case "poisoned":
      return { intensity: v.intensity };
    case "freezing": {
      const cold: NonNullable<StatusEffectParams["cold"]> = { mode: v.coldMode };
      if (mode === "apply") {
        cold.bar = v.coldBar;
        cold.step = v.coldStep;
      }
      if (v.coldMode !== "cold") return { cold };
      if (v.intensity === 0) return { cold: { ...cold, intervalSeconds: v.coldInterval } };
      return { intensity: v.intensity, cold };
    }
    case "restrained": {
      if (v.by === "character") return { by: v.by, holderId: v.holderId };
      const { dice, value } = v.difficulty;
      if (v.difficultyMode === "later" || (v.difficultyMode === "dice" && !dice?.length)) return { by: "thing" };
      const difficulty = rollsOnServer(v) ? { dice } : { value };
      return { by: v.by, difficulty, difficultyDisplayMode: v.difficultyDisplayMode };
    }
    case "slowed":
      return { disadvantage: v.disadvantage };
    case "weakened":
    case "sense": {
      const params: StatusEffectParams = { exit: v.exit };
      if (v.kind === "sense") {
        params.level = v.level;
        if (v.sense === "tact") params.faces = ordered(FACES, v.faces);
      }
      if (params.level !== "nullified") {
        params.disadvantage = v.disadvantage;
        params.penalty = v.penalty;
      }
      if (v.exit === "recovery") {
        params.recoveryTest = v.recoveryTest;
        if (v.points !== undefined) params.points = v.points;
      }
      return params;
    }
    case "injured": {
      const injuries: StatusEffectParams["injuries"] = {};
      const injuryLevels: StatusEffectParams["injuryLevels"] = {};
      for (const d of DOMAINS) {
        const injury = v.injuries[d];
        if (injury === "none") continue;
        injuries[d] = injury;
        injuryLevels[d] = v.injuryLevels[d];
      }
      return { injuries, injuryLevels };
    }
    case "compelled":
      return { conduct: v.conduct.trim(), irresistible: v.irresistible };
    case "controlled":
      return v.controllerId ? { controllerId: v.controllerId } : {};
    default:
      return {};
  }
}

function whoSeesFromEffect(e: StatusEffect): { whoSees: WhoSees; ids: string[] } {
  const vis = e.visibility;
  switch (vis?.mode) {
    case "public": return { whoSees: "everyone", ids: [] };
    case "owner": return { whoSees: "ownerAndMaster", ids: [] };
    case "players": {
      const ids = vis.playerIds ?? [];
      return ids.length === 0 ? { whoSees: "masterOnly", ids } : { whoSees: "choose", ids };
    }
    default: return { whoSees: defaultWhoSees(e.kind), ids: [] };
  }
}

/** A edição parte do efeito do servidor. */
export function fromEffect(e: StatusEffect): StatusFormValues {
  const base = defaultValues(e);
  const p = e.params;
  const { whoSees, ids } = whoSeesFromEffect(e);
  const injuries = { ...base.injuries };
  for (const d of DOMAINS) injuries[d] = p.injuries?.[d] ?? "none";
  return {
    ...base,
    alias: e.alias ?? "", whoSees, seerPlayerIds: ids,
    domains: p.domains && p.domains.length > 0 ? [...p.domains] : base.domains,
    points: p.points,
    intensity: p.cold?.intervalSeconds ? 0 : p.intensity ?? base.intensity,
    coldMode: p.cold?.mode ?? base.coldMode,
    coldInterval: p.cold?.intervalSeconds ?? base.coldInterval,
    coldBar: p.cold?.bar,
    coldStep: p.cold?.step ?? base.coldStep,
    exit: p.exit ?? base.exit,
    recoveryTest: p.recoveryTest ?? base.recoveryTest,
    injuryLevels: { ...base.injuryLevels, ...p.injuryLevels },
    by: p.by ?? base.by, holderId: p.holderId,
    difficulty: p.difficulty ?? {},
    difficultyMode: p.difficulty?.dice?.length ? "dice" : p.difficulty?.value !== undefined ? "number" : "later",
    difficultyDisplayMode: p.difficultyDisplayMode ?? base.difficultyDisplayMode,
    penalty: p.penalty ?? base.penalty,
    level: p.level ?? base.level,
    disadvantage: p.disadvantage ?? base.disadvantage,
    faces: p.faces ? [...p.faces] : [],
    injuries,
    conduct: p.conduct ?? "", irresistible: p.irresistible ?? false,
    controllerId: p.controllerId,
  };
}

export type StatusFormContext = {
  mode: "apply" | "edit";
  /** Alvos do comando (também excluídos de Quem segura na edição). */
  recipientIds: readonly string[];
  ownerOf: (characterId: string) => StatusOwner;
};

export type ValidationResult = { ok: true } | { ok: false; reason: string };
const fail = (reason: string): ValidationResult => ({ ok: false, reason });

/** Ids de usuário (sem repetição) dos donos dos personagens de jogador marcados. NPC não conta. */
function seerUserIds(seers: readonly string[], ownerOf: (id: string) => StatusOwner): string[] {
  const out: string[] = [];
  for (const id of seers) {
    const o = ownerOf(id);
    if (!o.isNpc && o.ownerUserId && !out.includes(o.ownerUserId)) out.push(o.ownerUserId);
  }
  return out;
}

function between(n: number | undefined, min: number, max = Number.MAX_SAFE_INTEGER): boolean {
  return n !== undefined && Number.isInteger(n) && n >= min && n <= max;
}

export function validate(v: StatusFormValues, ctx: StatusFormContext): ValidationResult {
  if (v.kind === "paralyzed" && v.domains.length === 0) return fail("Marque ao menos uma parte que não obedece.");
  if (v.kind === "injured" && DOMAINS.every((d) => v.injuries[d] === "none")) return fail("Marque ao menos uma parte.");
  if (v.kind === "sense" && v.sense === "tact" && v.faces.length === 0) return fail("Marque ao menos uma face do Tato.");
  if (v.kind === "weakened" || (v.kind === "sense" && v.level === "impaired")) {
    if (v.disadvantage === 0 && !v.penalty) return fail("Escolha uma desvantagem ou uma penalidade.");
    if (!between(v.disadvantage, 0, 10) || !between(v.penalty, 0)) return fail("Confira a desvantagem e a penalidade.");
  }
  if (v.kind === "slowed" && !between(v.disadvantage, 1, 10)) return fail("Escolha uma desvantagem de 1 a 10.");
  if (v.kind === "restrained" && v.by === "character") {
    if (!v.holderId) return fail("Escolha quem segura.");
    if (ctx.recipientIds.includes(v.holderId)) return fail("Quem segura não pode estar em Aplicar em.");
  }
  if (v.kind === "freezing") {
    if (v.coldMode !== "cold" && !between(v.coldBar, 1)) return fail("Diga em quanto está a barra de frio.");
    if (v.coldMode === "cold" && !(v.intensity === 0 ? between(v.coldInterval, 1) : between(v.intensity, 1, 5))) {
      return fail("Confira a intensidade do frio.");
    }
    if (!between(v.coldStep, 0, 5) || !between(v.coldBar ?? 0, 0)) return fail("Confira o ponto de partida.");
  }
  if (["bleeding", "burning", "poisoned"].includes(v.kind) && !between(v.intensity, ctx.mode === "apply" ? 1 : 0)) {
    return fail("Confira a intensidade.");
  }
  const params = toParams(v, ctx.mode);
  if (params.points !== undefined && !between(params.points, 1)) return fail("Confira os pontos para se recuperar.");
  if (params.difficulty?.value !== undefined && !between(params.difficulty.value, 0, 999)) return fail("Escolha uma CD de 0 a 999.");
  if (Object.values(params.injuryLevels ?? {}).some((n) => !between(n, 1, 10))) return fail("Escolha uma desvantagem de 1 a 10.");
  if (v.kind === "compelled") {
    const len = v.conduct.trim().length;
    if (len === 0) return fail("Escreva a conduta.");
    if (len > 255) return fail("A conduta passa de 255 caracteres.");
  }
  if (v.alias.trim().length > 60) return fail("O apelido passa de 60 caracteres.");
  if (ctx.mode === "apply" && ctx.recipientIds.length === 0) return fail("Escolha ao menos um personagem.");
  if (v.whoSees === "choose" && seerUserIds(v.seers, ctx.ownerOf).length === 0) {
    return fail("Marque quem vê, ou escolha Só o mestre.");
  }
  return { ok: true };
}

/** R4/R6: a opção igual ao padrão do kind manda `default`; "Escolher" manda os donos marcados, sem repetição. */
export function toVisibility(v: StatusFormValues, ownerOf: (characterId: string) => StatusOwner): StatusVisibilityInput {
  const publicKind = isPublicKind(v.kind);
  switch (v.whoSees) {
    case "everyone": return publicKind ? { mode: "default" } : { mode: "public" };
    case "ownerAndMaster": return publicKind ? { mode: "owner" } : { mode: "default" };
    case "masterOnly": return { mode: "players", playerIds: [] };
    case "choose": return { mode: "players", playerIds: seerUserIds(v.seers, ownerOf) };
  }
}

/** O servidor substitui params por inteiro. Compare sempre com a versão viva do efeito. */
export function toEditPayload(
  effect: StatusEffect, v: StatusFormValues, ownerOf: (characterId: string) => StatusOwner,
): EditStatusEffectPayload {
  const payload: EditStatusEffectPayload = { statusEffectId: effect.id };
  const base = fromEffect(effect);
  const params = toParams(v, "edit");
  if (JSON.stringify(params) !== JSON.stringify(toParams(base, "edit"))) payload.params = params;
  if (base.alias !== v.alias.trim()) payload.alias = v.alias.trim();
  const visibility = toVisibility(v, ownerOf);
  if (base.whoSees !== v.whoSees || (visibility.mode === "players" && !sameIds(visibility.playerIds, base.seerPlayerIds))) {
    payload.visibility = visibility;
  }
  return payload;
}

export function sameIds(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((id) => b.includes(id));
}

export function matchesMetadata(effect: StatusEffect, { alias, visibility }: Pick<EditStatusEffectPayload, "alias" | "visibility">) {
  if (alias !== undefined && alias !== (effect.alias ?? "")) return false;
  if (!visibility) return true;
  if (visibility.mode !== (effect.visibility?.mode ?? "default")) return false;
  return visibility.mode !== "players" || sameIds(visibility.playerIds, effect.visibility?.playerIds ?? []);
}

export function addsUp(kind: StatusEffectKind): boolean {
  return ["bleeding", "burning", "poisoned", "stunned"].includes(kind);
}

export function matchingEffect(
  effects: readonly StatusEffect[] | undefined,
  item: Pick<StatusPickerItem, "kind" | "sense" | "aptitude">,
): StatusEffect | undefined {
  return effects?.find((e) => e.kind === item.kind && e.sense === item.sense && e.aptitude === item.aptitude);
}

/** Os tipos que somam continuam disponíveis. */
export function alreadyHas(
  statusEffects: Readonly<Record<string, readonly StatusEffect[]>>,
  characterId: string,
  item: Pick<StatusPickerItem, "kind" | "sense" | "aptitude">,
): boolean {
  return !addsUp(item.kind) && !!matchingEffect(statusEffects[characterId], item);
}

export function applyButtonLabel(names: readonly string[], verb = "Aplicar"): string {
  if (names.length === 0) return "Aplicar";
  return names.length === 1 ? `${verb} em ${names[0]}` : `${verb} nos ${names.length} personagens`;
}
/** No "Confira". */
export const confirmApplyLabel = (count: number, verb = "Aplicar"): string => `${verb} nos ${count}`;
