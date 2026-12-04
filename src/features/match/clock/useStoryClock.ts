import type { CombatState } from "../combat/combatReducer";
import { useStoryClockStore, useStoryClockView } from "./storyClockStore";

export { ALERT_AT } from "./storyClockStore";
export type { ClockPhase, StoryClockView } from "./storyClockStore";

/**
 * O relógio vivo lido direto por um componente: store próprio + assinatura. Re-renderiza quem
 * chama a cada tique — a página não usa isto (ela cria o store com `useStoryClockStore` e só os
 * widgets assinam); fica para quem precisa do valor inteiro num lugar só.
 */
export function useStoryClock(clock: CombatState["clock"], opts: { escalate: boolean }) {
  return useStoryClockView(useStoryClockStore(clock, opts));
}
