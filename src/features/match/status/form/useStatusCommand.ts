import { useEffect, useState } from "react";
import { useLatestCallback } from "../../../../hooks/useLatestCallback";
import type { WsError } from "../../combat/combatErrorMessages";
import type { ApplyStatusEffectPayload, EditStatusEffectPayload, StatusEffect } from "../../combat/combatMessages";
import { fromEffect, matchingEffect, matchesMetadata, toParams } from "../statusForm";

type Lists = Readonly<Record<string, readonly StatusEffect[] | undefined>>;
type Result = (before: Lists, after: Lists) => boolean;
type Sent = { matches: Result; before: Lists; baseError: WsError | null };
export type SendStatus<Payload> = (payload: Payload) => boolean | void;

type Options = {
  statusEffects: Lists;
  lastError: WsError | null;
  sentType: string;
  onSuccess: () => void;
};

function matchesParams(effect: StatusEffect, params: StatusEffect["params"], mode: "apply" | "edit") {
  // Normaliza só o que o mestre envia, sem os contadores de leitura. Na CD pedida em dados
  // compare os lados recebidos. O resultado da rolagem ainda não existia no envio.
  const current = toParams(fromEffect(effect), mode);
  if (params.difficulty?.dice && effect.params.difficulty?.dice) current.difficulty = { dice: effect.params.difficulty.dice };
  return JSON.stringify(current) === JSON.stringify(params);
}

export const removed = (characterId: string, id: string): Result =>
  (_, after) => !after[characterId]?.some((e) => e.id === id);

export const edited = (characterId: string, payload: EditStatusEffectPayload): Result => {
  const { statusEffectId, params } = payload;
  if (params?.intensity === 0) return removed(characterId, statusEffectId);
  return (_, after) => {
    const effect = after[characterId]?.find((e) => e.id === statusEffectId);
    if (!effect || !matchesMetadata(effect, payload)) return false;
    return !params || matchesParams(effect, params, "edit");
  };
};

/** Aplicar é atômico, mas cada personagem recebe uma mensagem. Basta uma mudança correspondente. */
export const applied = (payload: ApplyStatusEffectPayload): Result =>
  (before, after) => payload.characterIds.some((id) => {
    const old = matchingEffect(before[id], payload);
    const current = matchingEffect(after[id], payload);
    if (!current || !matchesMetadata(current, payload)) return false;
    if (!old) return matchesParams(current, payload.params, "apply");
    if (current.id !== old.id) return false;
    const field = payload.kind === "stunned" ? "points" : "intensity";
    const increment = payload.params[field] ?? 0;
    return increment ? current.params[field] === (old.params[field] ?? 0) + increment : !matchesMetadata(old, payload);
  });

/** Sem id de comando no fio, compare o resultado com a última lista, inclusive depois de uma cobrança. */
export function useStatusCommand({ statusEffects, lastError, sentType, onSuccess }: Options) {
  const [sent, setSent] = useState<Sent | null>(null);
  const [refusal, setRefusal] = useState<WsError | null>(null);
  const succeeded = useLatestCallback(onSuccess);
  useEffect(() => {
    if (!sent) return;
    if (lastError && lastError !== sent.baseError && lastError.sentType === sentType) {
      setRefusal(lastError);
      setSent(null);
    } else if (sent.before !== statusEffects) {
      if (sent.matches(sent.before, statusEffects)) {
        setSent(null);
        succeeded();
      } else {
        setSent({ ...sent, before: statusEffects });
      }
    }
  }, [sent, lastError, sentType, statusEffects, succeeded]);

  const run = (matches: Result, send: () => boolean | void) => {
    setRefusal(null);
    if (send() === false) return;
    setSent({ matches, before: statusEffects, baseError: lastError });
  };
  const reset = () => {
    setSent(null);
    setRefusal(null);
  };
  return { pending: !!sent, error: refusal, run, reset };
}
