import { useRef } from "react";

const sameMembers = <T,>(a: ReadonlySet<T>, b: ReadonlySet<T>) => {
  if (a.size !== b.size) return false;
  for (const v of a) if (!b.has(v)) return false;
  return true;
};

/** Devolve o Set anterior enquanto o conteúdo for o mesmo: quem depende da identidade (memo, camada Pixi) não re-renderiza à toa. */
export function useStableSet<T>(next: ReadonlySet<T>): ReadonlySet<T> {
  const ref = useRef(next);
  if (!sameMembers(ref.current, next)) ref.current = next;
  return ref.current;
}
