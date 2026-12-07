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
  /** `undefined` = intensidade não definida. */
  points?: number;
  hpPerRound: number;
  penalty: number;
  level: "impaired" | "nullified";
  disadvantage: boolean;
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
    hpPerRound: 1, // vida: padrão 1 (só é enviado nos quatro kinds de vida)
    penalty: item.kind === "slowed" ? 1 : 0,
    level: "impaired", disadvantage: true, faces: [],
    injuries: { attack: "none", defense: "none", movement: "none", dodge: "none" },
    conduct: "", irresistible: false, controllerId: undefined,
  };
}

const ordered = <T extends string>(order: readonly T[], marked: readonly T[]): T[] => order.filter((x) => marked.includes(x));

export function toParams(v: StatusFormValues): StatusEffectParams {
  switch (v.kind) {
    case "paralyzed": {
      const p: StatusEffectParams = { domains: ordered(DOMAINS, v.domains) };
      if (v.points !== undefined) p.points = v.points;
      return p;
    }
    case "stupefied":
    case "stunned":
      return v.points !== undefined ? { points: v.points } : {};
    case "bleeding": case "burning": case "freezing": case "poisoned":
      return { hpPerRound: v.hpPerRound };
    case "slowed":
      return { penalty: v.penalty };
    case "sense": {
      // Anulado não manda disadvantage/penalty (nem "neutros"): o servidor recusa.
      const p: StatusEffectParams = v.level === "nullified"
        ? { level: "nullified" } : { level: "impaired", disadvantage: v.disadvantage, penalty: v.penalty };
      if (v.sense === "tact") p.faces = ordered(FACES, v.faces);
      return p;
    }
    case "weakened":
      return { disadvantage: v.disadvantage, penalty: v.penalty };
    case "injured": {
      const injuries: NonNullable<StatusEffectParams["injuries"]> = {};
      for (const d of DOMAINS) if (v.injuries[d] !== "none") injuries[d] = v.injuries[d] as "hurt" | "disabled";
      return { injuries };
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
    hpPerRound: p.hpPerRound ?? base.hpPerRound,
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
  /** Quem recebe (só no apply). */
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

export function validate(v: StatusFormValues, ctx: StatusFormContext): ValidationResult {
  if (v.kind === "paralyzed" && v.domains.length === 0) return fail("Marque ao menos uma parte que não obedece.");
  if (v.kind === "injured" && DOMAINS.every((d) => v.injuries[d] === "none")) return fail("Marque ao menos uma parte.");
  const weighsNothing = !v.disadvantage && v.penalty <= 0;
  if (v.kind === "weakened" && weighsNothing) return fail("Marque a desvantagem ou ponha uma penalidade.");
  if (v.kind === "sense") {
    if (v.level === "impaired" && weighsNothing) return fail("Marque a desvantagem ou ponha uma penalidade.");
    if (v.sense === "tact" && v.faces.length === 0) return fail("Marque ao menos uma face do Tato.");
  }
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

/** Monta o payload de edição a partir do formulário (alias e visibilidade sempre enviados). */
export function toEditPayload(
  statusEffectId: string, v: StatusFormValues, ownerOf: (characterId: string) => StatusOwner,
): EditStatusEffectPayload {
  return { statusEffectId, params: toParams(v), alias: v.alias.trim(), visibility: toVisibility(v, ownerOf) };
}

/** O personagem já tem o `(kind, variante)`? Sentido por `sense`, debilitado por `aptitude`. */
export function alreadyHas(
  statusEffects: Readonly<Record<string, readonly StatusEffect[]>>,
  characterId: string,
  item: Pick<StatusPickerItem, "kind" | "sense" | "aptitude">,
): boolean {
  return (statusEffects[characterId] ?? []).some(
    (e) => e.kind === item.kind && e.sense === item.sense && e.aptitude === item.aptitude,
  );
}

export function applyButtonLabel(names: readonly string[]): string {
  if (names.length === 0) return "Aplicar";
  return names.length === 1 ? `Aplicar em ${names[0]}` : `Aplicar nos ${names.length} personagens`;
}
/** No "Confira". */
export const confirmApplyLabel = (count: number): string => `Aplicar nos ${count}`;
