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
 * Limite conhecido: sem resposta (socket caído) fica pendente, e qualquer mudança na lista de um alvo conta como
 * sucesso (inclusive de outro efeito chegando na mesma janela).
 * Serve ao Aplicar, ao Editar e ao Tirar: cada tela chama `run(personagens, () => send(...))`.
 */
export function useStatusCommand({ statusEffects, lastError, sentType, onSuccess }: Options) {
  const [sent, setSent] = useState<Sent | null>(null);
  const onSuccessRef = useRef(onSuccess);
  useEffect(() => { onSuccessRef.current = onSuccess; });

  // A recusa é travada no estado: o `lastError` some quando o mestre dispensa o aviso (ou é trocado por outro
  // erro), e o comando não pode voltar a "pendente" por isso. `run` e `reset` a zeram.
  const [refusal, setRefusal] = useState<WsError | null>(null);
  const fresh = sent !== null && lastError !== null && lastError !== sent.baseError && lastError.sentType === sentType
    ? lastError : null;
  if (fresh !== null && fresh !== refusal) setRefusal(fresh);

  const succeeded = sent !== null && sent.characterIds.some((id, i) => statusEffects[id] !== sent.baseLists[i]);

  useEffect(() => {
    if (!succeeded || refusal !== null) return;
    setSent(null);
    onSuccessRef.current();
  }, [succeeded, refusal]);

  // Referências lidas no instante do envio, não do render anterior.
  const listsRef = useRef(statusEffects);
  const errorRef = useRef(lastError);
  useEffect(() => { listsRef.current = statusEffects; errorRef.current = lastError; });

  const run = (characterIds: readonly string[], send: () => void) => {
    setRefusal(null);
    setSent({ characterIds, baseLists: characterIds.map((id) => listsRef.current[id]), baseError: errorRef.current });
    send();
  };

  /** Esquece o comando e a recusa mostrada (ex.: o mestre escolheu outro status). */
  const reset = () => {
    setSent(null);
    setRefusal(null);
  };

  return {
    pending: sent !== null && !succeeded && refusal === null,
    error: refusal,
    run,
    reset,
  };
}
