import { useEffect, useRef, useState } from "react";
import type { StatusEffect } from "../../combat/combatMessages";
import type { WsError } from "../../combat/combatErrorMessages";

type Lists = Readonly<Record<string, readonly StatusEffect[] | undefined>>;

type Sent = {
  characterIds: readonly string[];
  /** As listas dos personagens do comando no instante do envio (comparadas por referência). */
  baseLists: ReadonlyArray<readonly StatusEffect[] | undefined>;
  baseError: WsError | null;
};

type Options = {
  statusEffects: Lists;
  lastError: WsError | null;
  /** O tipo da mensagem (`apply_status_effect`, `edit_status_effect`, `remove_status_effect`). */
  sentType: string;
  /** Chegou o `status_effects_updated` de um dos personagens do comando: a tela fecha. */
  onSuccess: () => void;
};

/**
 * R8: o comando enviado fica "pendente"; sucesso = a lista de um dos personagens do comando mudou depois do
 * envio (o `status_effects_updated` troca a referência); recusa = um `lastError` novo com o mesmo `sentType`.
 * Serve ao Aplicar, ao Editar e ao Tirar: cada tela chama `run(personagens, () => send(...))`.
 */
export function useStatusCommand({ statusEffects, lastError, sentType, onSuccess }: Options) {
  const [sent, setSent] = useState<Sent | null>(null);
  const onSuccessRef = useRef(onSuccess);
  useEffect(() => { onSuccessRef.current = onSuccess; });

  const succeeded = sent !== null && sent.characterIds.some((id, i) => statusEffects[id] !== sent.baseLists[i]);
  const refused = sent !== null && lastError !== null && lastError !== sent.baseError && lastError.sentType === sentType;

  useEffect(() => {
    if (!succeeded || refused) return;
    setSent(null);
    onSuccessRef.current();
  }, [succeeded, refused]);

  // Referências lidas no instante do envio, não do render anterior.
  const listsRef = useRef(statusEffects);
  const errorRef = useRef(lastError);
  useEffect(() => { listsRef.current = statusEffects; errorRef.current = lastError; });

  const run = (characterIds: readonly string[], send: () => void) => {
    setSent({ characterIds, baseLists: characterIds.map((id) => listsRef.current[id]), baseError: errorRef.current });
    send();
  };

  return {
    pending: sent !== null && !succeeded && !refused,
    error: refused ? lastError : null,
    run,
  };
}
