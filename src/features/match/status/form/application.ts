import type { ApplyStatusEffectPayload, StatusEffect } from "../../combat/combatMessages";
import {
  addsUp, defaultValues, fromEffect, matchingEffect, matchesMetadata, rollsOnServer, sameIds,
  toParams, toVisibility, type StatusFormValues, type StatusPickerItem,
} from "../statusForm";
import type { StatusOwner } from "../statusVisibility";
import type { CharacterRow } from "./characterRow";

type Context = {
  item: StatusPickerItem;
  draft: Partial<StatusFormValues>;
  recipients: readonly string[];
  statusEffects: Readonly<Record<string, readonly StatusEffect[]>>;
  rows: readonly CharacterRow[];
  ownerOf: (id: string) => StatusOwner;
  seers: string[];
};

/** A soma não copia o apelido ou a lista de uma vítima a outra. A prévia também segue a cobrança ao vivo. */
export function application({ item, draft, recipients, statusEffects, rows, ownerOf, seers }: Context) {
  const base = defaultValues(item);
  base.seers = seers;
  const targets = addsUp(item.kind)
    ? recipients.map((id) => ({ id, effect: matchingEffect(statusEffects[id], item) }))
    : [];
  const existing = targets.map(({ effect }) => effect).filter((effect) => effect !== undefined);
  const adding = existing.length > 0;
  const allAdding = adding && existing.length === recipients.length;
  // No lote misto quem ainda não tem o efeito entra sem apelido e com o público padrão do tipo.
  const newIds = adding ? targets.filter(({ effect }) => !effect).map(({ id }) => id) : [];
  const saved = existing.map(fromEffect);
  if (newIds.length) saved.push(base);
  const aliasChanged = draft.alias !== undefined;
  const visibilityChanged = draft.whoSees !== undefined || draft.seers !== undefined;
  const mixedAlias = !aliasChanged && saved.some((s) => s.alias !== saved[0].alias);
  const mixedVisibility = !visibilityChanged && saved.some((s) =>
    s.whoSees !== saved[0].whoSees || !sameIds(s.seerPlayerIds, saved[0].seerPlayerIds));
  if (adding && !mixedAlias) base.alias = saved[0].alias;
  if (adding && !mixedVisibility) {
    base.whoSees = saved[0].whoSees;
    if (base.whoSees === "choose") {
      base.seers = rows.filter((r) => saved[0].seerPlayerIds.includes(ownerOf(r.characterId).ownerUserId ?? "")).map((r) => r.characterId);
    }
  }

  const values = { ...base, ...draft };
  const alias = values.alias.trim();
  const payload: ApplyStatusEffectPayload = {
    characterIds: [...recipients],
    kind: item.kind,
    ...(item.sense && { sense: item.sense }),
    ...(item.aptitude && { aptitude: item.aptitude }),
    params: toParams(values),
    ...((adding ? aliasChanged : !!alias) && { alias }),
    ...((!adding || visibilityChanged) && { visibility: toVisibility(values, ownerOf) }),
    ...(item.kind === "unconscious" && !values.bringProne && { bringAlong: { prone: false } }),
  };
  const verb = allAdding ? "Somar" : rollsOnServer(values) ? "Rolar e aplicar" : "Aplicar";
  const unchanged = allAdding && item.kind === "stunned" && !payload.params.points
    && existing.every((effect) => matchesMetadata(effect, payload));
  const sums = !adding ? [] : targets.map(({ id, effect }) => {
    const field = item.kind === "stunned" ? "points" : "intensity";
    const before = effect?.params[field] ?? 0;
    return { id, before, after: before + (values[field] ?? 0) };
  });
  return { values, payload, verb, sums, newIds, mixedAlias, mixedVisibility, unchanged };
}
