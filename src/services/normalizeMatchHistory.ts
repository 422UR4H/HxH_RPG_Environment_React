import type { HistoryRound, HistoryScene, HistoryTurn, MatchHistory } from "../types/matchHistory";

type WireTurn = Omit<HistoryTurn, "statusEffects"> & { statusEffects?: HistoryTurn["statusEffects"] | null };
type WireRound = Omit<HistoryRound, "turns"> & { turns?: WireTurn[] | null };
type WireScene = Omit<HistoryScene, "rounds"> & { rounds?: WireRound[] | null };
type WireHistory = Omit<MatchHistory, "scenes" | "characters"> & {
  scenes?: WireScene[] | null;
  characters?: MatchHistory["characters"] | null;
};

/**
 * `GET /matches/{id}/history`: o corpo é 1:1 com o contrato, salvo o que o Go pode mandar como
 * `null` ou omitir. Aqui, uma vez, na entrada: `characters` ausente vira `{}` e
 * `turns[].statusEffects` ausente/`null` vira `[]`. O resto do histórico passa como veio.
 */
export function normalizeMatchHistory(raw: WireHistory): MatchHistory {
  return {
    ...raw,
    scenes: (raw.scenes ?? []).map((scene) => ({
      ...scene,
      rounds: (scene.rounds ?? []).map((round) => ({
        ...round,
        turns: (round.turns ?? []).map((turn) => ({ ...turn, statusEffects: turn.statusEffects ?? [] })),
      })),
    })),
    characters: raw.characters ?? {},
  };
}
