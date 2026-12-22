// src/features/match/combat/useLiveMapSync.ts
//
// Fila de fix (Task 13, round 1): os cinco handlers de parede/mapa, o `npcMap` e o
// `liveWalls`/`livePieces`/`fog` que eles atualizam eram idênticos entre GamePlayerPage
// e GameMasterPage — copiados verbatim. Centraliza aqui. Peças e paredes vêm só do
// servidor (`map_full_state` e as mensagens de peça/parede), para os dois papéis (F13).
import { useCallback, useMemo, useState } from "react";
import type { CampaignMaster } from "../../../types/campaign";
import type { CharacterPrivateSummary } from "../../../types/characterSheet";
import type { BgImage, FogState, GridShape, Piece, SlotCoord, WallSegment } from "../../../types/tacticalMap";

type Options = {
  campaign: CampaignMaster | undefined;
};

export function useLiveMapSync({ campaign }: Options) {
  const [identity, setIdentity] = useState<{ mapUuid?: string; mapRevision?: number; visitedMapUuids?: string[] }>({});
  const [liveWalls, setLiveWalls] = useState<WallSegment[]>([]);
  const [livePieces, setLivePieces] = useState<Piece[] | null>(null);
  // Grade e fundo do tabuleiro da PARTIDA, do último `map_full_state` — a mesa desenha com
  // eles, não com os do mapa da campanha (REST). `undefined` = ainda não chegou.
  const [boardGrid, setBoardGrid] = useState<GridShape | undefined>(undefined);
  const [boardBg, setBoardBg] = useState<BgImage | undefined>(undefined);
  // O `fogMode` vem só do `map_full_state`, que sempre o traz — nunca do mapa da campanha.
  const [fog, setFog] = useState<FogState>({ fogMode: "explored", visiblePolygons: [] });

  const handleWallStateChanged = useCallback((wallId: string, open: boolean, locked: boolean) => {
    setLiveWalls((prev) => prev.map((w) => (w.id === wallId ? { ...w, open, locked } : w)));
  }, []);

  const handleWallHpChanged = useCallback(
    (wallId: string, hp: number, maxHp: number, destroyed: boolean) => {
      setLiveWalls((prev) =>
        prev.map((w) => (w.id === wallId ? { ...w, hp, maxHp, destroyed } : w)),
      );
    },
    [],
  );

  const handleMapFullState = useCallback(
    (s: {
      mapUuid?: string;
      mapRevision?: number;
      visitedMapUuids?: string[];
      pieces: Piece[];
      walls: WallSegment[];
      visiblePolygons: Array<Array<[number, number]>>;
      fogMode: "live" | "explored";
      grid?: GridShape;
      bg?: BgImage;
    }) => {
      setIdentity({ mapUuid: s.mapUuid, mapRevision: s.mapRevision, visitedMapUuids: s.visitedMapUuids });
      setBoardGrid(s.grid);
      setBoardBg(s.bg);
      setLiveWalls(s.walls);
      setLivePieces(s.pieces);
      setFog({ fogMode: s.fogMode, visiblePolygons: s.visiblePolygons });
    },
    [],
  );

  const handleVisibilityUpdated = useCallback((polys: Array<Array<[number, number]>>) => {
    setFog((f) => ({ ...f, visiblePolygons: polys }));
  }, []);

  const handleWallRevealed = useCallback((wall: WallSegment) => {
    setLiveWalls((prev) => prev.map((w) => (w.id === wall.id ? wall : w)));
  }, []);

  // F3 (amended, browser batch 2): the server moves a piece by itself when a turn (or a
  // Shift/passed-Dash escape reaction) opens. `characterId`/`visible`/`z` are OMITTED
  // (not defaulted) by useMatchWs when the wire omits them — mirrors useLobbyWs's own
  // piece_moved parsing, and LobbyPage.tsx's handler (its own version of this function)
  // patches ONLY the slot of an already-known piece for the same reason: a bare
  // "it moved to X" for a piece we already track must not stomp its characterId/visible
  // back to blank/true. Unlike the lobby, this DOES update z/characterId/visible in place
  // when the wire provides them (not just on insert) — elevation is load-bearing in
  // combat (§7.2's z "height" offset), so a piece_moved that carries a new z must apply
  // it. A piece not yet known is inserted only when characterId is present (same rule the
  // lobby uses) — without it there's no character to attach the new piece to.
  const handlePieceMoved = useCallback(
    (pieceId: string, slot: SlotCoord, characterId?: string, visible?: boolean, z?: number) => {
      setLivePieces((prev) => {
        const list = prev ?? [];
        const idx = list.findIndex((p) => p.id === pieceId);
        if (idx !== -1) {
          const existing = list[idx];
          const next = [...list];
          next[idx] = {
            ...existing,
            characterId: characterId ?? existing.characterId,
            visible: visible ?? existing.visible,
            coord: { slot, z: z ?? existing.coord.z },
          };
          return next;
        }
        // Nothing to attach a brand-new piece to, and nothing actually changes.
        if (!characterId) return prev;
        return [...list, { id: pieceId, characterId, coord: { slot, z: z ?? 0 }, visible: visible ?? true }];
      });
    },
    [],
  );

  // F3: pairs with piece_moved — sent instead of it when the piece left this viewer's
  // fog (still exists on the board, just no longer visible to them).
  const handlePieceRemoved = useCallback((pieceId: string) => {
    setLivePieces((prev) => (prev ? prev.filter((p) => p.id !== pieceId) : prev));
  }, []);

  const npcMap = useMemo(() => {
    const m = new Map<string, CharacterPrivateSummary>();
    (campaign?.characterSheets ?? []).forEach((cs) => m.set(cs.uuid, cs));
    return m;
  }, [campaign]);

  return {
    ...identity,
    liveWalls,
    livePieces,
    boardGrid,
    boardBg,
    fog,
    npcMap,
    handleWallStateChanged,
    handleWallHpChanged,
    handleMapFullState,
    handleVisibilityUpdated,
    handleWallRevealed,
    handlePieceMoved,
    handlePieceRemoved,
  };
}
