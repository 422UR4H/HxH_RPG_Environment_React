import type { IconType } from "react-icons";
import {
  GiBleedingWound, GiBlindfold, GiBodyBalance, GiBrokenBone, GiBrokenShield, GiDeathSkull, GiDespair,
  GiElectric, GiFallDown, GiFire, GiHand, GiHood, GiJumpAcross, GiKnockedOutStars, GiLungs, GiManacles,
  GiNoseSide, GiPoisonBottle, GiPuppet, GiSleepy, GiSnail, GiSnowflake1, GiSoundWaves, GiSpiralBloom,
  GiTerror, GiTongue,
} from "react-icons/gi";
import { colors } from "../../../styles/tokens";
import type { Aptitude, SenseKind, StatusEffect, StatusEffectKind } from "../combat/combatMessages";

export type StatusFamily = "body" | "bodyPart" | "sense" | "test" | "life" | "air" | "guard" | "mind" | "presence" | "dead";

type KindInfo = { family: StatusFamily; label: string; icon: IconType };

/** Subidas da barra no degrau 5 até a morte por frio. */
export const LETHAL_COLD_RISES = 30;

// A ordem das chaves é a ordem do diagrama dentro da família.
const KINDS: Record<StatusEffectKind, KindInfo> = {
  paralyzed: { family: "body", label: "Paralisado", icon: GiElectric },
  stupefied: { family: "body", label: "Atônito", icon: GiTerror },
  stunned: { family: "body", label: "Atordoado", icon: GiKnockedOutStars },
  unconscious: { family: "body", label: "Inconsciente", icon: GiSleepy },
  restrained: { family: "body", label: "Preso", icon: GiManacles },
  injured: { family: "bodyPart", label: "Lesionado", icon: GiBrokenBone },
  slowed: { family: "bodyPart", label: "Lento", icon: GiSnail },
  sense: { family: "sense", label: "Sentido", icon: GiBlindfold },
  weakened: { family: "test", label: "Debilitado", icon: GiDespair },
  bleeding: { family: "life", label: "Sangrando", icon: GiBleedingWound },
  burning: { family: "life", label: "Queimando", icon: GiFire },
  poisoned: { family: "life", label: "Envenenado", icon: GiPoisonBottle },
  asphyxiating: { family: "air", label: "Asfixiando", icon: GiLungs },
  freezing: { family: "air", label: "Congelando", icon: GiSnowflake1 },
  prone: { family: "guard", label: "Caído", icon: GiFallDown },
  airborne: { family: "guard", label: "No ar", icon: GiJumpAcross },
  openGuard: { family: "guard", label: "Guarda aberta", icon: GiBrokenShield },
  compelled: { family: "mind", label: "Compelido", icon: GiSpiralBloom },
  controlled: { family: "mind", label: "Controlado", icon: GiPuppet },
  hidden: { family: "presence", label: "Escondido", icon: GiHood },
  dead: { family: "dead", label: "Morto", icon: GiDeathSkull },
};

const FAMILY_ORDER: StatusFamily[] = ["body", "bodyPart", "sense", "test", "life", "air", "guard", "mind", "presence", "dead"];
const KIND_ORDER = Object.keys(KINDS) as StatusEffectKind[];
const SENSE_ORDER: SenseKind[] = ["vision", "hearing", "smell", "tact", "taste"];
const APTITUDE_ORDER: Aptitude[] = ["physical", "mental", "spiritual"];

// Gênero do sentido: Visão e Audição são femininos.
const SENSES: Record<SenseKind, { name: string; feminine: boolean; icon: IconType }> = {
  vision: { name: "Visão", feminine: true, icon: GiBlindfold },
  hearing: { name: "Audição", feminine: true, icon: GiSoundWaves },
  smell: { name: "Olfato", feminine: false, icon: GiNoseSide },
  tact: { name: "Tato", feminine: false, icon: GiHand },
  taste: { name: "Paladar", feminine: false, icon: GiTongue },
};

const APTITUDES: Record<Aptitude, { label: string; color: string }> = {
  physical: { label: "Corpo debilitado", color: colors.statusEffectWeakenedPhysical },
  mental: { label: "Mente debilitada", color: colors.statusEffectWeakenedMental },
  spiritual: { label: "Espírito debilitado", color: colors.statusEffectWeakenedSpiritual },
};

const FAMILY_COLOR: Record<StatusFamily, string> = {
  body: colors.statusEffectBody,
  bodyPart: colors.statusEffectBodyPart,
  sense: colors.statusEffectSense,
  // Sem token próprio: Debilitado sempre usa a cor da aptidão (ver statusColor).
  test: colors.statusEffectWeakenedPhysical,
  life: colors.statusEffectLife,
  air: colors.statusEffectAir,
  guard: colors.statusEffectGuard,
  mind: colors.statusEffectMind,
  presence: colors.statusEffectPresence,
  dead: colors.statusEffectDead,
};

export function statusFamily(e: StatusEffect): StatusFamily {
  return KINDS[e.kind].family;
}

export function statusLabel(e: StatusEffect): string {
  if (e.kind === "sense" && e.sense) {
    const s = SENSES[e.sense];
    const level = e.params.level === "nullified" ? "anulad" : "prejudicad";
    return `${s.name} ${level}${s.feminine ? "a" : "o"}`;
  }
  if (e.kind === "weakened" && e.aptitude) return APTITUDES[e.aptitude].label;
  return KINDS[e.kind].label;
}

export function statusColor(e: StatusEffect): string {
  if (e.kind === "dead") return colors.statusEffectDead;
  if (e.kind === "weakened" && e.aptitude) return APTITUDES[e.aptitude].color;
  return FAMILY_COLOR[KINDS[e.kind].family];
}

export function statusIcon(e: StatusEffect): IconType {
  if (e.kind === "sense" && e.sense) {
    const faces = e.params.faces;
    if (e.sense === "tact" && faces?.includes("balance") && !faces.includes("touch")) return GiBodyBalance;
    return SENSES[e.sense].icon;
  }
  return KINDS[e.kind].icon;
}

/** O ícone do tipo, sem precisar de um efeito (ex.: a marca "Escondido" do histórico). */
export function kindIcon(kind: StatusEffectKind): IconType {
  return KINDS[kind].icon;
}

/** Complemento da etiqueta. O servidor decide quem pode conhecer a CD e a barra. */
export function statusDetail(e: StatusEffect): string | undefined {
  const { difficulty, cold } = e.params;
  if (e.kind === "restrained" && difficulty?.value !== undefined) return `· CD ${difficulty.value}`;
  if (e.kind !== "freezing" || !cold?.mode) return undefined;
  if (cold.mode !== "cold") return "· se aquecendo";
  return cold.bar === undefined ? "· no frio" : undefined;
}

export function statusNumber(e: StatusEffect): number | string | undefined {
  const p = e.params;
  switch (e.kind) {
    case "paralyzed":
    case "stupefied":
    case "stunned":
      return p.points;
    case "sense":
    case "weakened":
      return p.points ?? (p.penalty ? `−${p.penalty}` : undefined);
    case "bleeding":
    case "burning":
    case "poisoned":
      return p.intensity;
    case "freezing":
      return p.cold?.bar || undefined;
    default:
      return undefined;
  }
}

function rank(e: StatusEffect): number[] {
  if (e.kind === "dead") return [-1, 0, 0]; // Morto sempre primeiro
  const variant = e.kind === "sense" && e.sense ? SENSE_ORDER.indexOf(e.sense)
    : e.kind === "weakened" && e.aptitude ? APTITUDE_ORDER.indexOf(e.aptitude) : 0;
  return [FAMILY_ORDER.indexOf(KINDS[e.kind].family), KIND_ORDER.indexOf(e.kind), variant];
}

/** Nova lista na ordem do diagrama; Morto primeiro; estável para o resto. */
export function sortStatuses(list: StatusEffect[]): StatusEffect[] {
  return list
    .map((e, i) => ({ e, i, r: rank(e) }))
    .sort((a, b) => {
      for (let k = 0; k < 3; k++) if (a.r[k] !== b.r[k]) return a.r[k] - b.r[k];
      return a.i - b.i;
    })
    .map((x) => x.e);
}

export function isDead(list: readonly StatusEffect[]): boolean {
  return list.some((e) => e.kind === "dead");
}

// Conjunto vazio constante: sem mortos a identidade não muda, e o mapa (memo) não redesenha.
const NO_DEAD: ReadonlySet<string> = new Set();

// Quem está morto, para escurecer a peça no mapa. `seenIds` (jogador): quem está fora dele não conta
// — o reducer pode guardar a última lista de quem saiu da vista.
export function deadCharacterIds(
  map: Record<string, StatusEffect[]>,
  seenIds?: ReadonlySet<string>,
): ReadonlySet<string> {
  const ids = Object.entries(map)
    .filter(([id, list]) => (!seenIds || seenIds.has(id)) && isDead(list))
    .map(([id]) => id);
  return ids.length === 0 ? NO_DEAD : new Set(ids);
}

// A causa de uma ação cancelada, como substantivo ("Perdida por atordoamento"). Chaves do fio.
const BLOCK_NOUNS: Readonly<Record<string, string>> = {
  paralyzed: "paralisia",
  stunned: "atordoamento",
  stupefied: "espanto",
  unconscious: "inconsciência",
  dead: "morte",
  restrained: "prisão",
  injured: "lesão",
  prone: "queda",
  controlled: "controle",
  compelled: "compulsão",
  asphyxiating: "asfixia",
  freezing: "congelamento",
  slowed: "lentidão",
};

const has = (obj: object, key: string) => Object.prototype.hasOwnProperty.call(obj, key);

/**
 * O substantivo da causa; fora da tabela, o nome do status em minúsculas (tipo desconhecido, o próprio tipo).
 * `hasOwnProperty` (o lib do projeto é ES2020, sem `Object.hasOwn`): um tipo como "toString" não pode cair no protótipo.
 */
export function blockedByNoun(kind: string): string {
  if (has(BLOCK_NOUNS, kind)) return BLOCK_NOUNS[kind];
  return has(KINDS, kind) ? KINDS[kind as StatusEffectKind].label.toLowerCase() : kind;
}
