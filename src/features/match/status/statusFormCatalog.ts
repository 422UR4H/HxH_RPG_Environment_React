import type { IconType } from "react-icons";
import type { Aptitude, SenseKind, StatusEffect, StatusEffectKind } from "../combat/combatMessages";
import { statusColor, statusIcon, statusLabel, type StatusFamily } from "./statusCatalog";

/** Uma entrada escolhível do "picker": um `(kind, variante)` que o mestre pode aplicar. */
export type StatusPickerItem = {
  /** Estável: "paralyzed", "sense:vision", "weakened:physical". */
  key: string;
  kind: StatusEffectKind;
  sense?: SenseKind;
  aptitude?: Aptitude;
  /** Nome no picker (Sentido pelo nome do sentido: "Visão"). */
  name: string;
  icon: IconType;
  color: string;
  family: StatusFamily;
};

export type StatusPickerGroup = { family: StatusFamily; label: string; items: StatusPickerItem[] };

export const SENSE_NAMES: Record<SenseKind, string> = {
  vision: "Visão", hearing: "Audição", smell: "Olfato", tact: "Tato", taste: "Paladar",
};
const SENSES: SenseKind[] = ["vision", "hearing", "smell", "tact", "taste"];
const APTITUDES: Aptitude[] = ["physical", "mental", "spiritual"];

function build(kind: StatusEffectKind, family: StatusFamily, sense?: SenseKind, aptitude?: Aptitude): StatusPickerItem {
  // Efeito de mentira só para reaproveitar nome, ícone e cor do catálogo da F3.
  const probe: StatusEffect = { id: "", kind, sense, aptitude, params: { level: "impaired" }, appliedAt: "" };
  return {
    key: sense ? `sense:${sense}` : aptitude ? `weakened:${aptitude}` : kind,
    kind, sense, aptitude,
    name: sense ? SENSE_NAMES[sense] : statusLabel(probe),
    icon: statusIcon(probe),
    color: statusColor(probe),
    family,
  };
}

function plain(family: StatusFamily, kinds: StatusEffectKind[]): StatusPickerItem[] {
  return kinds.map((k) => build(k, family));
}

// Ordem da grade do desktop: 3 colunas, linha por linha (maiores famílias primeiro).
export const PICKER_GROUPS: StatusPickerGroup[] = [
  { family: "body", label: "Consciência e corpo", items: plain("body", ["paralyzed", "stupefied", "stunned", "unconscious", "restrained"]) },
  { family: "sense", label: "Sentidos", items: SENSES.map((s) => build("sense", "sense", s)) },
  { family: "life", label: "Vida", items: plain("life", ["bleeding", "burning", "poisoned"]) },
  { family: "test", label: "Testes", items: APTITUDES.map((a) => build("weakened", "test", undefined, a)) },
  { family: "guard", label: "Guarda", items: plain("guard", ["prone", "airborne", "openGuard"]) },
  { family: "mind", label: "Mente", items: plain("mind", ["compelled", "controlled"]) },
  { family: "bodyPart", label: "Parte do corpo", items: plain("bodyPart", ["injured", "slowed"]) },
  { family: "air", label: "Sobrevivência", items: plain("air", ["asphyxiating", "freezing"]) },
  { family: "presence", label: "Presença", items: plain("presence", ["hidden"]) },
];

export const PICKER_ITEMS: StatusPickerItem[] = PICKER_GROUPS.flatMap((g) => g.items);

const DESCRIPTIONS: Partial<Record<StatusEffectKind, string>> = {
  paralyzed: "O que está marcado não obedece; a mente está inteira.",
  stupefied: "A mente trava: não age e não reage.",
  stunned: "Fora de ação: não age, não reage e não usa os sentidos.",
  unconscious: "Sem consciência: não age, não reage. Traz o Caído junto.",
  restrained: "Não se desloca, mas age e reage normalmente.",
  injured: "As partes marcadas estão machucadas ou inutilizadas.",
  slowed: "Desvantagem nos testes de Agilidade e Celeridade.",
  sense: "Prejudicado pesa nos testes do sentido; anulado faz o teste falhar.",
  weakened: "Desvantagem em todo teste da aptidão.",
  bleeding: "Perde vida a cada round.",
  burning: "Perde vida a cada round.",
  freezing: "O frio piora com o tempo: deixa lento, enfraquece, apaga e pode matar.",
  poisoned: "Perde vida a cada round.",
  asphyxiating: "Sem ar.",
  prone: "No chão: esquiva, repelir e escape ficam mais difíceis.",
  airborne: "Não muda a trajetória; sem esquiva por reflexo e sem escapar.",
  openGuard: "Descuidado: sem esquiva por reflexo e sem repelir. Sai quando a batalha acaba.",
  compelled: "Carrega uma conduta imposta. O sistema avisa o mestre quando ele age.",
  controlled: "Outro manda no personagem.",
  hidden: "Quem não o percebeu não o vê em lugar nenhum.",
  dead: "Morreu: não age, não reage e todos o veem.",
};

/** Uma linha sob o título da folha/janela. Aceita o item do picker ou um efeito já existente. */
export function describeItem(item: { kind: StatusEffectKind }): string {
  return DESCRIPTIONS[item.kind] ?? "";
}

const ALIASES: Record<string, string[]> = {
  "sense:vision": ["Cego", "Ofuscado"],
  "sense:hearing": ["Surdo", "Zumbido"],
  "sense:tact": ["Tonto", "Vertigem", "Dormente"],
  "weakened:physical": ["Enjoado", "Febril", "Fraco"],
  "weakened:mental": ["Abalado", "Confuso"],
  "weakened:spiritual": ["Aura abalada", "Desanimado"],
  paralyzed: ["Em choque", "Travado"],
  stupefied: ["Em pânico", "Horrorizado"],
  restrained: ["Agarrado", "Amarrado", "Soterrado", "Pendurado"],
  compelled: ["Amedrontado", "Hipnotizado", "Em fúria"],
  hidden: ["Furtivo", "Emboscado"],
  openGuard: ["Desprevenido", "Surpreso"],
  burning: ["Em chamas"],
  asphyxiating: ["Afogando", "Estrangulado"],
};

/** Sugestões de apelido (contrato §3); vazio = campo livre. */
export function aliasSuggestions(item: Pick<StatusPickerItem, "key">): string[] {
  return ALIASES[item.key] ?? [];
}
