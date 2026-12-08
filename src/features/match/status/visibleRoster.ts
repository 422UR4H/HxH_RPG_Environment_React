import type { Participant } from "../../../types/match";
import type { NpcCard } from "../combat/combatMessages";

/** Nome de quem a mesa não sabe nomear: um NPC sem card (o servidor não o mandou). */
const UNKNOWN_NPC_NAME = "Desconhecido";

/**
 * O NPC do `npc_cards` (ou só o id, sem card) no formato que a lista de Personagens espera. Sem
 * `playerUuid` o card ganha o selo NPC; sem card, o nome é "Desconhecido" e o avatar, o padrão.
 */
export function npcCardParticipant(id: string, card?: NpcCard): Participant {
  return {
    uuid: `npc-card-${id}`,
    joinedAt: "",
    characterSheet: {
      uuid: id,
      nickName: card?.nickName ?? UNKNOWN_NPC_NAME,
      avatarUrl: card?.avatarUrl,
      masterUuid: card?.masterUuid,
      createdAt: "",
      updatedAt: "",
    },
  };
}

/**
 * A lista do jogador: os personagens que ele enxerga (os próprios mais os que o servidor manda nas
 * barras — a regra única é o `seenIds` da página), na ordem dos participantes.
 *
 * Com `npcCards`, os ids vistos que não são participantes (o REST não manda NPC ao jogador) entram no
 * fim, com o nome e o rosto do card. O card sozinho não põe ninguém na lista: só o `seenIds` decide.
 */
export function visibleRoster(
  participants: Participant[],
  seenIds: ReadonlySet<string>,
  npcCards?: ReadonlyMap<string, NpcCard>,
): Participant[] {
  const seen = participants.filter((p) => seenIds.has(p.characterSheet.uuid));
  if (!npcCards) return seen;
  const known = new Set(participants.map((p) => p.characterSheet.uuid));
  const npcs = [...seenIds].filter((id) => !known.has(id)).map((id) => npcCardParticipant(id, npcCards.get(id)));
  return npcs.length === 0 ? seen : [...seen, ...npcs];
}
