import type { Participant } from "../../../types/match";
import type { StatusEffect } from "../combat/combatMessages";

export type StatusOwner = { isNpc: boolean; ownerUserId?: string };

function joinNames(names: string[]): string {
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} e ${names[names.length - 1]}`;
}

/** O que o cartão do mestre diz sobre quem vê. */
export function whoSeesLabel(
  e: StatusEffect,
  owner: StatusOwner,
  playerName: (userId: string) => string,
): string {
  if (e.public === true) return "público";
  const v = e.visibility;
  if (v?.mode === "players") {
    const ids = v.playerIds ?? [];
    if (ids.length === 0) return "só o mestre";
    const isOwner = (id: string) => !owner.isNpc && id === owner.ownerUserId;
    // "dono" vem primeiro; os demais na ordem recebida.
    const names = [...ids.filter(isOwner).map(() => "dono"), ...ids.filter((id) => !isOwner(id)).map(playerName)];
    return joinNames(["mestre", ...names]);
  }
  return owner.isNpc ? "só o mestre" : "mestre e dono";
}

/** Mestre: o que a mesa não vê fica apagado. Jogador: nunca. */
export function isDimmedForMaster(e: StatusEffect): boolean {
  return e.public === false;
}

/** Quando o jogador não tem personagem na partida (ou não é conhecido). */
export const UNKNOWN_PLAYER_NAME = "um jogador";

/** O jogador é chamado pelo apelido do primeiro personagem dele na partida (na ordem dos participantes). */
export function playerNameFromParticipants(participants: readonly Participant[], userId: string): string {
  return participants.find((p) => p.characterSheet.playerUuid === userId)?.characterSheet.nickName || UNKNOWN_PLAYER_NAME;
}
