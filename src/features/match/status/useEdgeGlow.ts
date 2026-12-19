import { useEffect, useRef, useState } from "react";
import type { TableEvent } from "../combat/combatReducer";
import type { StatusGain } from "./usePlayerStatusNotices";
import { glowColor } from "./playerStatus";
import { prefersReducedMotion } from "../../../utils/prefersReducedMotion";
import { colors } from "../../../styles/tokens";

/** Um disparo da luz: `seq` muda a cada um (é a `key` que reinicia a animação). */
export type EdgeGlow = { seq: number; color: string; reduced: boolean };

/**
 * Quando a luz na borda do mapa pisca, e de que cor. Dois gatilhos, o último vence (a luz é uma só):
 * - ganho de status de um personagem meu: o `lastGain` do `usePlayerStatusNotices` (o mesmo diff dos avisos,
 *   sem um segundo); cor = a do status principal;
 * - dano: um `hp_changed` novo em `events` (chegado depois de montar), `hpChange < 0`, de um personagem meu.
 * Se os dois chegam no mesmo quadro, o dano é o último a disparar. `match_full_state` não troca `lastGain`
 * nem apaga `events`: reconectar não pisca de novo por nada que já tinha chegado.
 */
export function useEdgeGlow(
  gain: StatusGain | null,
  events: readonly TableEvent[],
  myActorIds: ReadonlySet<string>,
): EdgeGlow | null {
  const [glow, setGlow] = useState<EdgeGlow | null>(null);
  const fired = useRef(0);
  const mountedAt = useRef(Date.now());
  const seenGainSeq = useRef(gain?.seq ?? null);
  const seenEvent = useRef<TableEvent | undefined>(events[events.length - 1]);

  const fire = (color: string) => {
    fired.current += 1;
    setGlow({ seq: fired.current, color, reduced: prefersReducedMotion() });
  };

  useEffect(() => {
    if (!gain || gain.seq === seenGainSeq.current) return;
    seenGainSeq.current = gain.seq;
    fire(glowColor(gain.effects));
  }, [gain]);

  useEffect(() => {
    const last = events[events.length - 1];
    if (last === seenEvent.current) return;
    // `events` só cresce pelo fim (e perde o começo ao passar de 200): tudo depois do último visto é novo.
    const from = seenEvent.current ? events.lastIndexOf(seenEvent.current) + 1 : 0;
    seenEvent.current = last;
    const damaged = events
      .slice(from)
      .some((e) => e.kind === "hp_changed" && e.hpChange < 0 && e.receivedAt >= mountedAt.current && myActorIds.has(e.characterId));
    if (damaged) fire(colors.statusEffectLife);
  }, [events, myActorIds]);

  return glow;
}
