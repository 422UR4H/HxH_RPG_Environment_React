import { useRef } from "react";
import type { QueuedAction, StatusEffect } from "../combat/combatMessages";

const sameEntries = (a: Record<string, StatusEffect[]>, b: Record<string, StatusEffect[]>) => {
  const keys = Object.keys(b);
  return Object.keys(a).length === keys.length && keys.every((k) => a[k] === b[k]);
};

/**
 * Os status atuais só dos atores que têm ação na fila, para os avisos do cartão. Devolve o mesmo objeto
 * enquanto as listas DESSES atores forem as mesmas (o reducer troca só a lista de quem mudou): o painel da
 * Fila, que é `memo`, não re-renderiza quando o status de outro personagem muda.
 */
export function useQueueStatuses(
  all: Record<string, StatusEffect[]>,
  queue: readonly QueuedAction[],
): Record<string, StatusEffect[]> {
  const next: Record<string, StatusEffect[]> = {};
  for (const q of queue) if (all[q.actorId]) next[q.actorId] = all[q.actorId];
  const ref = useRef(next);
  if (!sameEntries(ref.current, next)) ref.current = next;
  return ref.current;
}
