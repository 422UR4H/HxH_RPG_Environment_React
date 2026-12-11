import type { QueuedAction, StatusEffect, StatusNote } from "../combat/combatMessages";

type Domain = "attack" | "defense" | "movement" | "dodge";

/** Um aviso de status no cartão da ação na fila: a etiqueta do status + a frase. */
export type StatusNoteLine = { key: string; effect: StatusEffect; text: string };

const DOMAIN_TEXT: Record<Domain, string> = {
  attack: "Usa o ataque, que está inutilizado.",
  defense: "Usa a defesa, que está inutilizada.",
  movement: "Usa o movimento, que está inutilizado.",
  dodge: "Usa a esquiva, que está inutilizada.",
};

const DOMAINS: Domain[] = ["attack", "defense", "movement", "dodge"];

/**
 * Os domínios que a ação usa — espelha `ActionDomains` do servidor: ataque e finta → ataque;
 * defesa → defesa; esquiva → esquiva; movimento → movimento. Interagir e só perícias não usam.
 */
export function actionDomains(action: NonNullable<QueuedAction["action"]>): Set<Domain> {
  const used = new Set<Domain>();
  if (action.attack || action.feint) used.add("attack");
  if (action.defense) used.add("defense");
  if (action.dodge) used.add("dodge");
  if (action.move) used.add("movement");
  return used;
}

function conductText(conduct: string | undefined, irresistible: boolean | undefined): string {
  return `Compelido a: ${conduct ?? ""}${irresistible ? " · irresistível" : ""}`;
}

/**
 * Os avisos da ação calculados dos status ATUAIS do ator (espelha `statusNotesFor` do servidor): um
 * Lesionado com o domínio inutilizado só avisa se a ação usa o domínio; o Compelido avisa sempre.
 */
export function currentStatusNotes(
  effects: readonly StatusEffect[],
  action: NonNullable<QueuedAction["action"]>,
): StatusNoteLine[] {
  const used = actionDomains(action);
  const out: StatusNoteLine[] = [];
  for (const effect of effects) {
    if (effect.kind === "injured") {
      for (const d of DOMAINS) {
        if (effect.params.injuries?.[d] === "disabled" && used.has(d)) {
          out.push({ key: `${effect.id}:${d}`, effect, text: DOMAIN_TEXT[d] });
        }
      }
    } else if (effect.kind === "compelled") {
      out.push({ key: effect.id, effect, text: conductText(effect.params.conduct, effect.params.irresistible) });
    }
  }
  return out;
}

/** O retrato do fio (`statusNotes`) como linhas — só para quando o mestre não tem a lista do ator. */
export function wireStatusNotes(notes: readonly StatusNote[] | undefined): StatusNoteLine[] {
  return (notes ?? []).map((n, i) => ({
    key: `wire:${i}`,
    effect: {
      id: `wire:${i}`, kind: n.kind, appliedAt: "",
      params: { conduct: n.conduct, irresistible: n.irresistible },
    },
    text: n.domain ? DOMAIN_TEXT[n.domain] : conductText(n.conduct, n.irresistible),
  }));
}

/**
 * Os avisos de uma ação da fila. Com a lista de status do mestre (`statusEffects`), vale o de agora
 * (sem entrada = o ator não tem nenhum); sem ela, o retrato do fio.
 */
export function queueStatusNotes(
  queued: QueuedAction,
  statusEffects: Record<string, StatusEffect[]> | undefined,
): StatusNoteLine[] {
  if (!statusEffects || !queued.action) return wireStatusNotes(queued.statusNotes);
  return currentStatusNotes(statusEffects[queued.actorId] ?? [], queued.action);
}
