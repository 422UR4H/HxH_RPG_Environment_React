import { useCallback, useInsertionEffect, useRef } from "react";

/**
 * Uma função de identidade fixa que sempre chama a versão mais nova de `fn` — a closure do
 * último render, nunca um estado velho. Serve para handlers que descem para um filho memorizado
 * (o mapa): o filho não re-renderiza só porque o pai criou a função de novo.
 *
 * Só para handlers de evento (toque, soltura, pointerup). Nunca chame durante o render: lá ela
 * ainda vê a closure do render anterior, e o filho memorizado não re-renderiza quando o
 * resultado mudaria — para isso, `useCallback` com as dependências completas.
 */
export function useLatestCallback<A extends unknown[], R>(fn: (...args: A) => R): (...args: A) => R {
  const ref = useRef(fn);
  // Antes de qualquer layout effect (inclusive dos filhos): quem chama num efeito já vê a nova.
  useInsertionEffect(() => {
    ref.current = fn;
  });
  return useCallback((...args: A) => ref.current(...args), []);
}
