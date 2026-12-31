// Modelo puro (sem React) do que o jogador vê sobre os próprios status: avisos, luz na borda,
// cadeado e bloqueio parcial. A cópia dos textos é a aprovada pelo PD (F5, "Cópia dos avisos"):
// qualquer mudança aqui é mudança de texto aprovado.
import { colors } from "../../../styles/tokens";
import type { Aptitude, SenseKind, StatusEffect, StatusEffectKind } from "../combat/combatMessages";
import { sortStatuses, statusColor } from "./statusCatalog";

/** Um trecho de texto; a UI pinta o negrito (nos avisos fortes, em vermelho). */
export type TextPart = { text: string; bold?: boolean };

type Domain = NonNullable<StatusEffect["params"]["domains"]>[number];

/** Une com ", " e " e ": "a", "a e b", "a, b e c". */
export function joinPt(items: readonly string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} e ${items[items.length - 1]}`;
}

const t = (text: string): TextPart => ({ text });
const b = (text: string): TextPart => ({ text, bold: true });

// ---- Forma de estado ("ficou {estado}", "não está mais {estado}") ----

const KIND_STATE: Record<StatusEffectKind, string> = {
  paralyzed: "paralisado",
  stupefied: "atônito",
  stunned: "atordoado",
  unconscious: "inconsciente",
  restrained: "preso",
  injured: "lesionado",
  slowed: "lento",
  // Só por tipo (sem sentido/aptidão, como em `blockedBy`): formas genéricas.
  sense: "com um sentido afetado",
  weakened: "debilitado",
  bleeding: "sangrando",
  burning: "queimando",
  freezing: "congelando",
  poisoned: "envenenado",
  asphyxiating: "sem ar",
  prone: "caído",
  airborne: "no ar",
  openGuard: "com a guarda aberta",
  compelled: "compelido",
  controlled: "controlado",
  hidden: "escondido",
  dead: "morto",
};

const SENSE_INFO: Record<SenseKind, { name: string; feminine: boolean }> = {
  vision: { name: "visão", feminine: true },
  hearing: { name: "audição", feminine: true },
  smell: { name: "olfato", feminine: false },
  tact: { name: "tato", feminine: false },
  taste: { name: "paladar", feminine: false },
};

const WEAKENED_STATE: Record<Aptitude, string> = {
  physical: "com o corpo debilitado",
  mental: "com a mente debilitada",
  spiritual: "com o espírito debilitado",
};

/** Estado de um tipo só pelo tipo (o `blockedBy` do servidor não traz sentido nem aptidão). */
export function kindState(kind: StatusEffectKind): string {
  return KIND_STATE[kind];
}

export function statusState(e: StatusEffect): string {
  if (e.kind === "sense" && e.sense) {
    const s = SENSE_INFO[e.sense];
    const nullified = e.params.level === "nullified";
    const adjective = `${nullified ? "anulad" : "prejudicad"}${s.feminine ? "a" : "o"}`;
    return `com ${s.feminine ? "a" : "o"} ${s.name} ${adjective}`;
  }
  if (e.kind === "weakened" && e.aptitude) return WEAKENED_STATE[e.aptitude];
  return KIND_STATE[e.kind];
}

// ---- Importância (R3) ----

// Quem impede de agir e reagir.
const OUT_OF_ACTION: ReadonlySet<StatusEffectKind> = new Set(["dead", "unconscious", "stunned", "stupefied"]);

/** Os que impedem agir primeiro; dentro de cada grupo, a ordem de `sortStatuses`. */
function byImportance(list: readonly StatusEffect[]): StatusEffect[] {
  const sorted = sortStatuses([...list]);
  return [...sorted.filter((e) => OUT_OF_ACTION.has(e.kind)), ...sorted.filter((e) => !OUT_OF_ACTION.has(e.kind))];
}

function mainOf(list: readonly StatusEffect[]): StatusEffect {
  const first = byImportance(list)[0];
  if (!first) throw new Error("playerStatus: lista de efeitos vazia (quem chama checa antes)");
  return first;
}

/** O primeiro efeito que tira o personagem de ação (R3), ou null. */
export function isOutOfAction(list: readonly StatusEffect[]): StatusEffect | null {
  return byImportance(list).find((e) => OUT_OF_ACTION.has(e.kind)) ?? null;
}

/**
 * R4: o personagem deixou de estar fora de ação? Devolve os impeditivos que saíram (para a frase do
 * "Já pode agir") quando `prev` tinha algum e `next` não tem nenhum; senão, null.
 */
export function canActAgainFrom(
  prev: readonly StatusEffect[] | undefined,
  next: readonly StatusEffect[],
): StatusEffect[] | null {
  if (!prev || isOutOfAction(next)) return null;
  const removed = prev.filter((e) => OUT_OF_ACTION.has(e.kind));
  return removed.length > 0 ? byImportance(removed) : null;
}

/** Cor da luz na borda (R9): a do efeito principal. */
export function glowColor(effects: readonly StatusEffect[]): string {
  return statusColor(mainOf(effects));
}

// ---- Aviso de ganho ----

export type GainNotice = { parts: TextPart[]; strong: boolean; tone: string };

export type GainNoticeContext = {
  /** O personagem que ganhou o status (para o "controlado por si mesmo"). */
  characterId: string;
  /** Nome de um personagem pelo id, ou `undefined` quando NÃO se sabe quem é. Não passe o `nameOf`
   *  da página direto: ele devolve "Desconhecido" para id desconhecido, e isso viraria um nome. */
  nameOf: (id: string) => string | undefined;
  /** Com mais de um personagem na mesa a UI passa o nome, e o aviso começa por ele em negrito (R1). */
  characterName?: string;
};

const DOMAIN_VERB: Record<Domain, string> = {
  attack: "atacar", defense: "defender", movement: "se mover", dodge: "esquivar",
};

const INJURY_ORDER: Array<{ domain: Domain; noun: string; feminine: boolean }> = [
  { domain: "attack", noun: "Ataque", feminine: false },
  { domain: "defense", noun: "Defesa", feminine: true },
  { domain: "movement", noun: "Movimento", feminine: false },
  { domain: "dodge", noun: "Esquiva", feminine: true },
];

function injuries(e: StatusEffect): string {
  const items: string[] = [];
  for (const { domain, noun, feminine } of INJURY_ORDER) {
    const level = e.params.injuries?.[domain];
    if (!level) continue;
    const word = level === "disabled" ? "inutilizad" : "machucad";
    const text = `${noun} ${word}${feminine ? "a" : "o"}`;
    items.push(items.length === 0 ? text : text.charAt(0).toLowerCase() + text.slice(1));
  }
  return items.join("; ");
}

function endSentence(s: string): string {
  return /[.!?]$/.test(s) ? s : `${s}.`;
}

function gainParts(e: StatusEffect, ctx: GainNoticeContext): TextPart[] {
  const p = e.params;
  const drain = (state: string, tail: string): TextPart[] => {
    const n = p.intensity;
    const loss = n === undefined ? "vida por segundo"
      : n % 10 === 0 ? `${n / 10} de vida por segundo` : `${n} de vida a cada 10 segundos`;
    return [t("Você está "), b(state), t(`. Perde ${loss}${tail}.`)];
  };
  switch (e.kind) {
    case "restrained":
      return [t("Você está "), b("preso"), t(". Não se desloca, mas age e reage normalmente.")];
    case "sense": {
      if (!e.sense) return [t("Você está "), b(statusState(e)), t(".")];
      const s = SENSE_INFO[e.sense];
      if (p.level === "nullified") {
        if (e.sense === "vision") return [t("Você "), b("não consegue enxergar"), t(". Seus ataques e defesas ficam mais difíceis.")];
        if (e.sense === "hearing") return [t("Você "), b("não consegue ouvir"), t(". Seus testes de audição falham.")];
        return [t("Você "), b(`perdeu o ${s.name}`), t(`. Seus testes de ${s.name} falham.`)];
      }
      return [
        t(s.feminine ? "Sua " : "Seu "), b(`${s.name} está ${s.feminine ? "prejudicada" : "prejudicado"}`),
        t(`. Seus testes de ${s.name} ficam mais difíceis.`),
      ];
    }
    case "weakened":
      if (e.aptitude === "mental") return [t("Sua "), b("mente está debilitada"), t(". Seus testes mentais ficam mais difíceis.")];
      if (e.aptitude === "spiritual") return [t("Seu "), b("espírito está debilitado"), t(". Seus testes espirituais ficam mais difíceis.")];
      return [t("Seu "), b("corpo está debilitado"), t(". Seus testes físicos ficam mais difíceis.")];
    case "bleeding":
      return drain("sangrando", " até ser socorrido");
    case "burning":
      return drain("queimando", "");
    case "freezing":
      return [t("Você está "), b("congelando"), t(". Quanto mais tempo no frio, pior.")];
    case "poisoned":
      return drain("envenenado", "");
    case "prone":
      return [t("Você "), b("caiu"), t(". No chão, só rola ou desliza; esquivar por reflexo e repelir ficam mais difíceis.")];
    case "compelled": {
      const conduct = p.conduct?.trim();
      const parts = [t("Você se sente "), b("compelido"), t(conduct ? ` a: ${endSentence(conduct)}` : ".")];
      if (p.irresistible) parts.push(t(" Não dá para resistir."));
      return parts;
    }
    case "stunned":
    case "stupefied":
    case "unconscious":
      return [t("Você está "), b(KIND_STATE[e.kind]), t(". Não pode agir nem reagir enquanto durar.")];
    case "dead":
      return [t("Você "), b("morreu"), t(". Não pode agir nem reagir.")];
    case "paralyzed": {
      const verbs = (p.domains ?? []).map((d) => DOMAIN_VERB[d]);
      return [t("Você está "), b("paralisado"), t(verbs.length > 0 ? `. Não consegue ${joinPt(verbs)}.` : ".")];
    }
    case "injured": {
      const detail = injuries(e);
      return [t("Você está "), b("lesionado"), t(detail ? `. ${detail}.` : ".")];
    }
    case "slowed":
      return [t("Você está "), b("lento"), t(". Seus testes de agilidade e celeridade ficam mais difíceis.")];
    case "asphyxiating":
      return [t("Você está "), b("sem ar"), t(".")];
    case "airborne":
      return [t("Você está "), b("no ar"), t(". Não muda a trajetória; sem esquiva por reflexo e sem escapar.")];
    case "openGuard":
      return [t("Sua "), b("guarda está aberta"), t(". Sem esquiva por reflexo e sem repelir até a batalha acabar.")];
    case "controlled": {
      // Controlar a si mesmo, ou controlador desconhecido: sem nome.
      const name = p.controllerId && p.controllerId !== ctx.characterId ? ctx.nameOf(p.controllerId) : undefined;
      return name
        ? [t("Você está sendo "), b("controlado"), t(` por ${name}.`)]
        : [t("Você está sendo "), b("controlado"), t(".")];
    }
    case "hidden":
      return [t("Você está "), b("escondido"), t(". Quem não te percebeu não te vê.")];
  }
}

const namePrefix = (name: string | undefined): TextPart[] => (name ? [b(`${name}:`), t(" ")] : []);

/**
 * Aviso de ganho (R3): UM aviso para todos os ganhos de uma mensagem, com a frase do mais importante.
 * `effects` não pode ser vazio. Forte = o principal impede de agir (a UI pinta o negrito em vermelho);
 * `tone` é o token de cor da borda (o vermelho do `errorBox` nos fortes).
 */
export function gainNotice(effects: readonly StatusEffect[], ctx: GainNoticeContext): GainNotice {
  const main = mainOf(effects);
  const strong = OUT_OF_ACTION.has(main.kind);
  return {
    parts: [...namePrefix(ctx.characterName), ...gainParts(main, ctx)],
    strong,
    tone: strong ? colors.feedbackDanger : statusColor(main),
  };
}

export function warmingNotice(name?: string): TextPart[] {
  return [...namePrefix(name), t("Você está "), b("se aquecendo"), t(". Os efeitos do frio saem aos poucos.")];
}

/** Cor da borda do "Já pode agir": o verde do site (`green500`, o do "aceitar"/confirmar). */
export const CAN_ACT_AGAIN_TONE: string = colors.actionConfirm;

/** "Você não está mais {estado}. **Já pode agir.**" (R4); `removed` não pode ser vazio. */
export function canActAgainNotice(removed: readonly StatusEffect[], characterName?: string): TextPart[] {
  return [...namePrefix(characterName), t(`Você não está mais ${statusState(mainOf(removed))}. `), b("Já pode agir.")];
}

/** "Sua ação **{descrição}** foi perdida porque você ficou {estados}." (R13). */
export function cancelledNotice(description: string, blockedBy?: readonly StatusEffectKind[]): TextPart[] {
  const tail = blockedBy && blockedBy.length > 0
    ? ` foi perdida porque você ficou ${joinPt(blockedBy.map(kindState))}.`
    : " foi perdida.";
  return [t("Sua ação "), b(description), t(tail)];
}

/** Compara por `id` (R2): id novo = ganhou, id que sumiu = perdeu; mesmo id editado não conta. */
export function diffStatuses(
  prev: readonly StatusEffect[] | undefined,
  next: readonly StatusEffect[],
): { gained: StatusEffect[]; lost: StatusEffect[] } {
  const before = prev ?? [];
  const beforeIds = new Set(before.map((e) => e.id));
  const nextIds = new Set(next.map((e) => e.id));
  return {
    gained: next.filter((e) => !beforeIds.has(e.id)),
    lost: before.filter((e) => !nextIds.has(e.id)),
  };
}

// ---- Cadeado (R10) e bloqueio parcial (R11) ----

/** O texto corrido das partes, sem o negrito (para o `S.Hint` e o `Tooltip`, que só têm texto simples). */
export function partsText(parts: readonly TextPart[]): string {
  return parts.map((p) => p.text).join("");
}

/** Motivo do cadeado (aviso forte). */
export function lockReason(e: StatusEffect): TextPart[] {
  if (e.kind === "dead") return [t("Você está "), b("morto"), t(" e não pode agir nem reagir.")];
  return [t("Você está "), b(statusState(e)), t(" e não pode agir nem reagir enquanto durar.")];
}

export type ActionBlock = {
  /** Fora de ação: o "Ação" fica bloqueado e abre o balão. */
  locked: StatusEffect | null;
  /** Por que o Mover está apagado (o painel abre), ou null. Só o Preso apaga botão. */
  move: TextPart[] | null;
  /**
   * O que só trava o ENVIO (Paralisado, decisão do dono 2026-12-11): a mente funciona, então o jogador monta a
   * ação normalmente; o "Enviar ação" fica travado enquanto o rascunho tiver essa parte. O motivo aparece
   * sempre que o ator está paralisado naquele domínio.
   */
  hold: { move: TextPart[] | null; attack: TextPart[] | null };
};

/** Lê só a lista recebida (o que o servidor mandou do ator). */
export function actionBlock(list: readonly StatusEffect[]): ActionBlock {
  const restrained = list.some((e) => e.kind === "restrained");
  const paralyzedWith = (domain: Domain) => list.some((e) => e.kind === "paralyzed" && e.params.domains?.includes(domain));
  return {
    locked: isOutOfAction(list),
    move: restrained ? [t("Você está "), b("preso"), t(" e não pode se deslocar.")] : null,
    hold: {
      move: paralyzedWith("movement") ? [t("Você está "), b("paralisado"), t(" e não pode se mover.")] : null,
      attack: paralyzedWith("attack") ? [t("Você está "), b("paralisado"), t(" e não pode atacar.")] : null,
    },
  };
}
