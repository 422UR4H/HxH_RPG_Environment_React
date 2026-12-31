import type { HistoryRound, HistoryScene, HistoryTurn, MatchHistory } from "../types/matchHistory";

type WireTurn = Omit<HistoryTurn, "statusEffects" | "automaticTests"> & {
  statusEffects?: HistoryTurn["statusEffects"] | null;
  automaticTests?: HistoryTurn["automaticTests"] | null;
};
type WireRound = Omit<HistoryRound, "turns"> & { turns?: WireTurn[] | null };
type WireScene = Omit<HistoryScene, "rounds"> & { rounds?: WireRound[] | null };
type WireHistory = Omit<MatchHistory, "scenes" | "characters"> & {
  scenes?: WireScene[] | null;
  characters?: MatchHistory["characters"] | null;
};

/**
 * `GET /matches/{id}/history`: o corpo é 1:1 com o contrato, salvo o que o Go pode mandar como
 * `null` ou omitir. Aqui, uma vez, na entrada: `characters` ausente vira `{}` e
 * listas de status e testes automáticos ausentes ou nulas no turno viram `[]`.
 */
export function normalizeMatchHistory(raw: WireHistory): MatchHistory {
  return {
    ...raw,
    scenes: (raw.scenes ?? []).map((scene) => ({
      ...scene,
      rounds: (scene.rounds ?? []).map((round) => ({
        ...round,
        turns: (round.turns ?? []).map((turn) => ({
          ...turn,
          statusEffects: turn.statusEffects ?? [],
          automaticTests: turn.automaticTests ?? [],
        })),
      })),
    })),
    characters: raw.characters ?? {},
  };
}
