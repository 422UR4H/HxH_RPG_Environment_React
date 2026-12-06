import type { Participant } from "../../../types/match";

/**
 * A lista do jogador: os personagens que ele enxerga (os próprios mais os que o servidor manda nas
 * barras — a regra única é o `seenIds` da página), na ordem dos participantes.
 */
export function visibleRoster(participants: Participant[], seenIds: ReadonlySet<string>): Participant[] {
  return participants.filter((p) => seenIds.has(p.characterSheet.uuid));
}
