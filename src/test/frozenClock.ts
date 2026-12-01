import { vi } from "vitest";

/**
 * Para o `performance.now` (o relógio das travas de toque duplo, `useSendGuard`): só anda quando o teste
 * manda. Com o relógio de verdade uma máquina ocupada passaria dos 400 ms entre dois toques.
 */
export function freezeClock(start = 1000) {
  let now = start;
  vi.spyOn(performance, "now").mockImplementation(() => now);
  return {
    advance: (ms: number) => {
      now += ms;
    },
  };
}
