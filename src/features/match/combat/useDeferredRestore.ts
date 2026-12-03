import { useCallback, useEffect, useRef } from "react";

/**
 * Uma volta adiada: `schedule(value, delay)` devolve `value` a `apply` depois de `delay` ms (no ato se
 * `delay <= 0`). `cancel()` desfaz a volta pendente e devolve o valor que ela traria (ou `undefined`
 * se não havia), para quem reabrir nesse tempo tratá-lo como o valor "de antes".
 */
export function useDeferredRestore<T>(apply: (value: T) => void) {
  const timer = useRef<number | undefined>(undefined);
  const pending = useRef<{ value: T } | null>(null);
  const applyRef = useRef(apply);
  useEffect(() => {
    applyRef.current = apply;
  });

  const cancel = useCallback((): T | undefined => {
    window.clearTimeout(timer.current);
    const was = pending.current;
    pending.current = null;
    return was?.value;
  }, []);

  const schedule = useCallback(
    (value: T, delay: number) => {
      cancel();
      if (delay <= 0) {
        applyRef.current(value);
        return;
      }
      pending.current = { value };
      timer.current = window.setTimeout(() => {
        pending.current = null;
        applyRef.current(value);
      }, delay);
    },
    [cancel],
  );

  useEffect(() => () => void cancel(), [cancel]);
  return { schedule, cancel };
}
