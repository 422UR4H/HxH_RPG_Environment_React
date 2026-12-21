import type { Participant } from "../../../types/match";
import { joinPt } from "../../../utils/joinPt";
import type { StatusEffect } from "../combat/combatMessages";

export type StatusOwner = { isNpc: boolean; ownerUserId?: string };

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
    return joinPt(["mestre", ...names]);
  }
  return owner.isNpc ? "só o mestre" : "mestre e dono";
}

/** O mestre distingue os efeitos privados. O jogador reconhece os que só ele e o mestre veem. */
export function isStatusDimmed(e: StatusEffect, isMaster: boolean): boolean {
  return isMaster ? e.public === false : e.onlyYou === true;
}

/** Quando o jogador não tem personagem na partida (ou não é conhecido). */
export const UNKNOWN_PLAYER_NAME = "um jogador";

/** O jogador é chamado pelo apelido do primeiro personagem dele na partida (na ordem dos participantes). */
export function playerNameFromParticipants(participants: readonly Participant[], userId: string): string {
  return participants.find((p) => p.characterSheet.playerUuid === userId)?.characterSheet.nickName || UNKNOWN_PLAYER_NAME;
}
