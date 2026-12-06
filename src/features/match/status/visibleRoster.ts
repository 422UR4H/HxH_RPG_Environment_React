import type { Participant } from "../../../types/match";
import type { BarsPayload } from "../combat/combatMessages";

/**
 * A lista do jogador: os personagens dele mais os que o servidor manda nas barras (dono ou enxerga),
 * na ordem dos participantes. Sem barras ainda, só os próprios.
 */
export function visibleRoster(
  participants: Participant[],
  ownIds: ReadonlySet<string>,
  bars: BarsPayload | null,
): Participant[] {
  const seen = new Set(bars?.characters.map((c) => c.characterId));
  return participants.filter((p) => ownIds.has(p.characterSheet.uuid) || seen.has(p.characterSheet.uuid));
}
