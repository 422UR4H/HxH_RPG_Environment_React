import { StrictMode } from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useMatchWs } from "../useMatchWs";
import { FakeWS, flushConnect, installFakeWebSocket } from "../../test/fakeWebSocket";

beforeEach(() => {
  installFakeWebSocket();
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("useMatchWs fog events", () => {
  it("parses map_full_state fog state", () => {
    const onMapFullState = vi.fn();
    renderHook(() =>
      useMatchWs({ matchUuid: "m1", token: "t", onMapFullState }),
    );
    const ws = flushConnect();
    ws.onopen?.();
    ws.emit("map_full_state", {
      pieces: [],
      walls: [{ id: "w1", wallType: "wall", maxHp: 100 }],
      visiblePolygons: [[{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }]],
      fogMode: "explored",
    });
    expect(onMapFullState).toHaveBeenCalledTimes(1);
    const arg = onMapFullState.mock.calls[0][0];
    expect(arg.fogMode).toBe("explored");
    expect(arg.walls[0].wallType).toBe("wall");
    expect(arg.visiblePolygons[0]).toEqual([[0, 0], [10, 0], [10, 10]]);
  });

  it("passes grid and bg of map_full_state (null bg stays null, absent stays undefined)", () => {
    const onMapFullState = vi.fn();
    renderHook(() => useMatchWs({ matchUuid: "m1", token: "t", onMapFullState }));
    const ws = flushConnect();
    ws.onopen?.();
    const grid = { kind: "square", cols: 2, rows: 2, cellSize: 64, skewRatio: 1, rotation: 0 };
    const bg = { url: "x", x: 0, y: 0, width: 1, height: 1, rotation: 0, opacity: 1 };
    ws.emit("map_full_state", { pieces: [], walls: [], visiblePolygons: [], fogMode: "live", grid, bg });
    ws.emit("map_full_state", { pieces: [], walls: [], visiblePolygons: [], fogMode: "live", grid, bg: null });
    ws.emit("map_full_state", { pieces: [], walls: [], visiblePolygons: [], fogMode: "live" });
    const calls = onMapFullState.mock.calls.map((c) => c[0]);
    expect(calls[0].grid).toEqual(grid);
    expect(calls[0].bg).toEqual(bg);
    expect(calls[1].bg).toBeNull();
    expect(calls[2].grid).toBeUndefined();
    expect(calls[2].bg).toBeUndefined();
  });

  it("parses visibility_updated", () => {
    const onVisibilityUpdated = vi.fn();
    renderHook(() =>
      useMatchWs({ matchUuid: "m1", token: "t", onVisibilityUpdated }),
    );
    const ws = flushConnect();
    ws.onopen?.();
    ws.emit("visibility_updated", {
      visiblePolygons: [[{ x: 1, y: 1 }, { x: 2, y: 1 }, { x: 2, y: 2 }]],
    });
    expect(onVisibilityUpdated).toHaveBeenCalledWith([[[1, 1], [2, 1], [2, 2]]]);
  });

  it("parses piece_view into PieceView", () => {
    const onPieceView = vi.fn();
    renderHook(() => useMatchWs({ matchUuid: "m1", token: "t", onPieceView }));
    const ws = flushConnect();
    ws.onopen?.();
    ws.emit("piece_view", {
      pieceId: "p1",
      visiblePolygons: [[{ x: 1, y: 1 }, { x: 2, y: 1 }, { x: 2, y: 2 }]],
      wallIds: ["w1"],
      pieceIds: ["p2"],
    });
    ws.emit("piece_view", { pieceId: "p1" });
    expect(onPieceView).toHaveBeenNthCalledWith(1, {
      pieceId: "p1",
      visiblePolygons: [[[1, 1], [2, 1], [2, 2]]],
      wallIds: ["w1"],
      pieceIds: ["p2"],
    });
    expect(onPieceView).toHaveBeenNthCalledWith(2, {
      pieceId: "p1", visiblePolygons: [], wallIds: [], pieceIds: [],
    });
  });

  it("sendWatchPieceView(null) sends an empty pieceId", () => {
    const { result } = renderHook(() => useMatchWs({ matchUuid: "m1", token: "t" }));
    const ws = flushConnect();
    act(() => { ws.onopen?.(); });
    act(() => { result.current.sendWatchPieceView(null); });
    act(() => { result.current.sendWatchPieceView("p9"); });
    expect(ws.sent("watch_piece_view")).toEqual([{ pieceId: "" }, { pieceId: "p9" }]);
  });

  // The server's piece shape is flat (pieceId/slot as siblings); the renderer reads
  // piece.coord.slot and piece.id. Forwarding the raw payload throws "Cannot read
  // properties of undefined (reading 'slot')" inside PieceSprite, which takes down the
  // whole Pixi tree — the map, the background and the fog all stop rendering.
  it("maps map_full_state pieces into the renderer's Piece shape", () => {
    const onMapFullState = vi.fn();
    renderHook(() =>
      useMatchWs({ matchUuid: "m1", token: "t", onMapFullState }),
    );
    const ws = flushConnect();
    act(() => { ws.onopen?.(); });
    act(() => {
      ws.emit("map_full_state", {
        pieces: [
          {
            pieceId: "9255b4e4",
            slot: { kind: "square", col: 18, row: 19 },
            characterId: "9fae82da",
            visible: true,
          },
        ],
        walls: [], visiblePolygons: [], fogMode: "explored",
      });
    });

    const arg = onMapFullState.mock.calls[0][0];
    const piece = arg.pieces[0];
    expect(piece.id).toBe("9255b4e4");
    expect(piece.characterId).toBe("9fae82da");
    expect(piece.visible).toBe(true);
    // The exact access that used to crash the renderer.
    expect(piece.coord.slot).toEqual({ kind: "square", col: 18, row: 19 });
    expect(piece.coord.z).toBe(0);
    // A piece without an id makes React fall back to duplicate keys.
    expect(piece.id).toBeTruthy();
  });

  it("keeps hex slots intact through the mapping", () => {
    const onMapFullState = vi.fn();
    renderHook(() =>
      useMatchWs({ matchUuid: "m1", token: "t", onMapFullState }),
    );
    const ws = flushConnect();
    act(() => { ws.onopen?.(); });
    act(() => {
      ws.emit("map_full_state", {
        pieces: [{ pieceId: "p", slot: { kind: "hex", q: 2, r: -3 }, characterId: "c" }],
        walls: [], visiblePolygons: [], fogMode: "live",
      });
    });
    expect(onMapFullState.mock.calls[0][0].pieces[0].coord.slot).toEqual({
      kind: "hex", q: 2, r: -3,
    });
  });

  it("carries piece elevation in from the wire", () => {
    const onMapFullState = vi.fn();
    renderHook(() =>
      useMatchWs({ matchUuid: "m1", token: "t", onMapFullState }),
    );
    const ws = flushConnect();
    act(() => { ws.onopen?.(); });
    act(() => {
      ws.emit("map_full_state", {
        pieces: [
          { pieceId: "high", slot: { kind: "square", col: 1, row: 1 }, characterId: "c", z: 3 },
          { pieceId: "ground", slot: { kind: "square", col: 2, row: 2 }, characterId: "c" },
        ],
        walls: [], visiblePolygons: [], fogMode: "explored",
      });
    });

    const pieces = onMapFullState.mock.calls[0][0].pieces;
    // The server used to send no elevation at all and the page patched it back in from
    // the REST map. That map no longer carries pieces for a player, so a dropped z here
    // means every piece silently sits on the ground.
    expect(pieces[0].coord.z).toBe(3);
    // Omitted by the server when it is 0 — absence means ground, not "unknown".
    expect(pieces[1].coord.z).toBe(0);
  });
});

// ─── O tabuleiro é do servidor (F13) ────────────────────────────────────────
//
// Desde B14 o servidor carrega o tabuleiro do banco e o manda em `map_full_state` a cada
// conexão; `map_state_sync` não escreve mais nada. O mestre conectando — na primeira vez, ao
// reconectar, numa sala que acabou de nascer (reinício) — não manda tabuleiro nenhum.

const matchFullStatePayload = { roundMode: "", bars: { seq: 0, prices: null, characters: null, order: null } };

describe("useMatchWs: o mestre não escreve o tabuleiro (F13)", () => {
  it("conectar, reconectar e cair numa sala vazia nunca manda map_state_sync", () => {
    renderHook(() => useMatchWs({ matchUuid: "m1", token: "t" }));

    const first = flushConnect();
    act(() => { first.onopen?.(); });
    act(() => {
      first.emit("map_full_state", {
        pieces: [{ pieceId: "p1", slot: { kind: "square", col: 1, row: 1 } }],
        walls: [], visiblePolygons: [], fogMode: "explored",
      });
      first.emit("match_full_state", matchFullStatePayload);
    });
    expect(first.sent("map_state_sync")).toEqual([]);

    // Reconexão numa sala sem tabuleiro (o registro não traz map_full_state).
    act(() => { first.onclose?.({ code: 1006 } as CloseEvent); });
    act(() => { vi.advanceTimersByTime(1000); });
    const second = FakeWS.instances[FakeWS.instances.length - 1];
    expect(second).not.toBe(first);
    act(() => { second.onopen?.(); });
    act(() => { second.emit("match_full_state", matchFullStatePayload); });
    expect(second.sent("map_state_sync")).toEqual([]);
  });
});

// ─── Wall events (server→client) ────────────────────────────────────────────

describe("useMatchWs wall events", () => {
  it("calls onWallStateChanged with the exact wallId, open and locked on wall_state_changed", () => {
    const onWallStateChanged = vi.fn();
    renderHook(() =>
      useMatchWs({ matchUuid: "m1", token: "t", onWallStateChanged }),
    );
    const ws = flushConnect();
    act(() => { ws.onopen?.(); });
    act(() => {
      ws.emit("wall_state_changed", { wallId: "wall-7", open: true, locked: false });
    });
    expect(onWallStateChanged).toHaveBeenCalledWith("wall-7", true, false);
  });

  it("calls onWallHpChanged with the exact wallId, hp, maxHp and destroyed on wall_hp_changed", () => {
    const onWallHpChanged = vi.fn();
    renderHook(() =>
      useMatchWs({ matchUuid: "m1", token: "t", onWallHpChanged }),
    );
    const ws = flushConnect();
    act(() => { ws.onopen?.(); });
    act(() => {
      ws.emit("wall_hp_changed", { wallId: "wall-9", hp: 40, maxHp: 100, destroyed: false });
    });
    expect(onWallHpChanged).toHaveBeenCalledWith("wall-9", 40, 100, false);
  });

  it("calls onWallHpChanged with destroyed=true when a wall's HP reaches 0", () => {
    const onWallHpChanged = vi.fn();
    renderHook(() =>
      useMatchWs({ matchUuid: "m1", token: "t", onWallHpChanged }),
    );
    const ws = flushConnect();
    act(() => { ws.onopen?.(); });
    act(() => {
      ws.emit("wall_hp_changed", { wallId: "wall-10", hp: 0, maxHp: 50, destroyed: true });
    });
    expect(onWallHpChanged).toHaveBeenCalledWith("wall-10", 0, 50, true);
  });

  it("calls onWallRevealed with the wall payload passed through untouched on wall_revealed", () => {
    const onWallRevealed = vi.fn();
    renderHook(() =>
      useMatchWs({ matchUuid: "m1", token: "t", onWallRevealed }),
    );
    const ws = flushConnect();
    act(() => { ws.onopen?.(); });
    act(() => {
      ws.emit("wall_revealed", {
        wall: {
          id: "wall-secret",
          p1: [0, 0], p2: [1, 0],
          wallType: "secret_door",
          material: "stone",
          move: false, sense: "none", direction: "both",
          open: false, locked: false,
          hp: 5, maxHp: 5, resistance: 0,
          destroyed: false, revealed: true,
        },
      });
    });
    expect(onWallRevealed).toHaveBeenCalledTimes(1);
    const wall = onWallRevealed.mock.calls[0][0];
    expect(wall.id).toBe("wall-secret");
    expect(wall.wallType).toBe("secret_door");
    expect(wall.maxHp).toBe(5);
    expect(wall.revealed).toBe(true);
  });
});

// ─── Piece events (server→client, F3) ───────────────────────────────────────
//
// The server moves a piece by itself when a turn's Move opens (or a Shift/passed-Dash
// escape reaction resolves) — piece_moved/piece_removed reuse the exact wire shape the
// lobby already parses (useLobbyWs.ts).

describe("useMatchWs piece events", () => {
  // Batch 2: onPieceMoved is called positionally (pieceId, slot, characterId?, visible?,
  // z?) — NOT a mapped Piece object — because characterId/visible/z must stay undefined
  // when the server's payload omits them (the caller, useLiveMapSync, decides whether
  // that means "keep the old value" or "use a default"; fromPiecePayload's defaulting is
  // wrong here, see the comment above parsePieceMovedSlot in useMatchWs.ts).
  it("calls onPieceMoved positionally with everything the payload carries", () => {
    const onPieceMoved = vi.fn();
    renderHook(() =>
      useMatchWs({ matchUuid: "m1", token: "t", onPieceMoved }),
    );
    const ws = flushConnect();
    act(() => { ws.onopen?.(); });
    act(() => {
      ws.emit("piece_moved", {
        pieceId: "p1",
        slot: { kind: "square", col: 5, row: 6 },
        characterId: "c1",
        visible: true,
        z: 1,
      });
    });
    expect(onPieceMoved).toHaveBeenCalledWith(
      "p1",
      { kind: "square", col: 5, row: 6 },
      "c1",
      true,
      1,
    );
  });

  // characterId/visible/z stay undefined (not defaulted) when the server omits them —
  // the whole point of the fix: the caller must be able to tell "omitted" from "false"/
  // "zero"/"blank" apart to patch only what changed on an already-known piece.
  it("leaves characterId/visible/z undefined when the server omits them", () => {
    const onPieceMoved = vi.fn();
    renderHook(() =>
      useMatchWs({ matchUuid: "m1", token: "t", onPieceMoved }),
    );
    const ws = flushConnect();
    act(() => { ws.onopen?.(); });
    act(() => {
      ws.emit("piece_moved", { pieceId: "p2", slot: { kind: "square", col: 0, row: 0 } });
    });
    expect(onPieceMoved).toHaveBeenCalledWith(
      "p2",
      { kind: "square", col: 0, row: 0 },
      undefined,
      undefined,
      undefined,
    );
  });

  it("keeps hex slots intact and drops a piece_moved with an invalid/missing slot.kind", () => {
    const onPieceMoved = vi.fn();
    renderHook(() =>
      useMatchWs({ matchUuid: "m1", token: "t", onPieceMoved }),
    );
    const ws = flushConnect();
    act(() => { ws.onopen?.(); });
    act(() => {
      ws.emit("piece_moved", { pieceId: "hex1", slot: { kind: "hex", q: 2, r: -3 } });
      // Same rule useLobbyWs.ts's parser applies: an unrecognized/incomplete slot.kind
      // means the whole message is dropped, never forwarded with a garbage slot.
      ws.emit("piece_moved", { pieceId: "bad1", slot: { kind: "triangle" } });
      ws.emit("piece_moved", { pieceId: "bad2", slot: {} });
      ws.emit("piece_moved", { pieceId: "bad3" });
    });
    expect(onPieceMoved).toHaveBeenCalledTimes(1);
    expect(onPieceMoved).toHaveBeenCalledWith(
      "hex1",
      { kind: "hex", q: 2, r: -3 },
      undefined,
      undefined,
      undefined,
    );
  });

  it("calls onPieceRemoved with the pieceId on piece_removed", () => {
    const onPieceRemoved = vi.fn();
    renderHook(() =>
      useMatchWs({ matchUuid: "m1", token: "t", onPieceRemoved }),
    );
    const ws = flushConnect();
    act(() => { ws.onopen?.(); });
    act(() => { ws.emit("piece_removed", { pieceId: "p1" }); });
    expect(onPieceRemoved).toHaveBeenCalledWith("p1");
  });
});

// ─── Lobby message types reused on the match socket (F5) ───────────────────
//
// The match socket is the same room.go connection the lobby uses — these broadcasts are
// legitimate here (a reconnecting player still gets room_state etc.), just unhandled by
// this hook. They must not trip the "unhandled message type" DEV warn.

describe("useMatchWs lobby message types", () => {
  it("does not warn on legitimate lobby broadcasts reused by the match socket", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    renderHook(() => useMatchWs({ matchUuid: "m1", token: "t" }));
    const ws = flushConnect();
    act(() => { ws.onopen?.(); });
    const ignored = [
      "room_state", "player_joined", "master_joined", "player_left",
      "master_left", "player_kicked", "chat_message", "match_started",
    ];
    for (const type of ignored) act(() => { ws.emit(type, {}); });
    expect(warnSpy).not.toHaveBeenCalled();
    warnSpy.mockRestore();
  });

  // `action_edited` é o ack master-only de `edit_action`: o efeito da edição já chega pelo
  // `resolution_updated` que vem junto, então a mensagem não tem o que fazer aqui.
  it("does not warn on action_edited", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    renderHook(() => useMatchWs({ matchUuid: "m1", token: "t" }));
    const ws = flushConnect();
    act(() => { ws.onopen?.(); });
    act(() => { ws.emit("action_edited", { turnId: "t1", actionId: "a1" }); });
    expect(warnSpy).not.toHaveBeenCalled();
    warnSpy.mockRestore();
  });

  it("still warns on a genuinely unknown type", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    renderHook(() => useMatchWs({ matchUuid: "m1", token: "t" }));
    const ws = flushConnect();
    act(() => { ws.onopen?.(); });
    act(() => { ws.emit("something_new", {}); });
    expect(warnSpy).toHaveBeenCalled();
    warnSpy.mockRestore();
  });
});

// ─── Outgoing actions (sendAction / sendMasterAction) ───────────────────────

describe("useMatchWs outgoing actions", () => {
  it("sendAction sends enqueue_action with the payload forwarded as-is", () => {
    const { result } = renderHook(() =>
      useMatchWs({ matchUuid: "m1", token: "t" }),
    );
    const ws = flushConnect();
    act(() => { ws.onopen?.(); });
    const payload = {
      targetId: ["char-1"],
      move: {
        from: [0, 0, 0] as [number, number, number],
        position: [1, 1, 0] as [number, number, number],
        category: "walk",
      },
    };
    act(() => { result.current.sendAction(payload); });
    const sent = JSON.parse(ws.send.mock.calls[0][0] as string);
    expect(sent.type).toBe("enqueue_action");
    expect(sent.payload).toEqual(payload);
  });

  // Final review, Important 2(a): sendAction/sendEnqueueAction/etc must report whether the
  // send actually left the socket — useMatchCombat gates ACTION_SENT (the ghost's birth)
  // on this, so a Declarar sent while reconnecting doesn't nascer an orphan ghost.
  it("sendAction returns true when the socket is OPEN and false when it is not", () => {
    const { result } = renderHook(() =>
      useMatchWs({ matchUuid: "m1", token: "t" }),
    );
    const ws = flushConnect();
    // Not open yet (still "connecting" in the fake — readyState defaults to OPEN=1 in
    // this fake, so force it closed to simulate a dropped/reconnecting socket).
    ws.readyState = 0;
    let sent = true;
    act(() => { sent = result.current.sendAction({ targetId: ["w1"] }); });
    expect(sent).toBe(false);
    expect(ws.send).not.toHaveBeenCalled();

    ws.readyState = 1;
    act(() => { sent = result.current.sendAction({ targetId: ["w1"] }); });
    expect(sent).toBe(true);
    expect(ws.send).toHaveBeenCalledTimes(1);
  });

  it("sendMasterAction sends enqueue_master_action with the payload forwarded as-is", () => {
    const { result } = renderHook(() =>
      useMatchWs({ matchUuid: "m1", token: "t" }),
    );
    const ws = flushConnect();
    act(() => { ws.onopen?.(); });
    const payload = {
      targetIds: ["wall-1", "wall-2"],
      interact: { kind: "reveal" },
    };
    act(() => { result.current.sendMasterAction(payload); });
    const sent = JSON.parse(ws.send.mock.calls[0][0] as string);
    expect(sent.type).toBe("enqueue_master_action");
    expect(sent.payload).toEqual(payload);
  });
});

// ─── Server error (error) ───────────────────────────────────────────────────

describe("useMatchWs error handling", () => {
  it("surfaces a server error with the type of the last send", () => {
    const onWsError = vi.fn();
    const { result } = renderHook(() =>
      useMatchWs({ matchUuid: "m1", token: "t", onWsError }),
    );
    const ws = flushConnect();
    ws.onopen?.();
    act(() => { result.current.sendAction({ targetId: ["w1"] }); });
    ws.emit("error", { code: "invalid_action", message: "actorId is required" });
    expect(onWsError).toHaveBeenCalledWith({
      code: "invalid_action",
      message: "actorId is required",
      sentType: "enqueue_action",
    });
  });

  it("keeps attributing an error to the last user command after a sendWatchPieceView", () => {
    const onWsError = vi.fn();
    const { result } = renderHook(() =>
      useMatchWs({ matchUuid: "m1", token: "t", onWsError }),
    );
    const ws = flushConnect();
    ws.onopen?.();
    act(() => { result.current.sendAction({ targetId: ["w1"] }); });
    act(() => { result.current.sendWatchPieceView("p1"); });
    ws.emit("error", { code: "invalid_action", message: "actorId is required" });
    expect(ws.sent("watch_piece_view")).toEqual([{ pieceId: "p1" }]);
    expect(onWsError).toHaveBeenCalledWith({
      code: "invalid_action",
      message: "actorId is required",
      sentType: "enqueue_action",
    });
  });

  it("does not throw on an unknown message type", () => {
    renderHook(() => useMatchWs({ matchUuid: "m1", token: "t" }));
    const ws = flushConnect();
    ws.onopen?.();
    expect(() => ws.emit("something_new", {})).not.toThrow();
  });
});

// ─── Combat messages and verbs (Task 5) ───────────────────────────────────

describe("useMatchWs combat", () => {
  it("forwards every combat message it knows", () => {
    const onCombatMessage = vi.fn();
    renderHook(() =>
      useMatchWs({ matchUuid: "m1", token: "t", onCombatMessage }),
    );
    const ws = flushConnect();
    ws.onopen?.();
    ws.emit("bars_updated", { seq: 2, prices: {}, characters: [], order: [] });
    ws.emit("turn_opened", { turnId: "t1", actorId: "c1", actionId: "a1", actionType: "" });
    expect(onCombatMessage).toHaveBeenCalledTimes(2);
    expect(onCombatMessage.mock.calls[1][0]).toEqual({
      type: "turn_opened",
      payload: { turnId: "t1", actorId: "c1", actionId: "a1", actionType: "" },
    });
  });

  it("sends the master verbs with the payloads the contract names", () => {
    const { result } = renderHook(() =>
      useMatchWs({ matchUuid: "m1", token: "t" }),
    );
    const ws = flushConnect();
    ws.onopen?.();
    act(() => {
      result.current.sendOpenNextAction();
      result.current.sendPullAction("a1");
      result.current.sendCloseTurn(true);
      result.current.sendChangeRoundMode("Race");
    });
    const sent = ws.send.mock.calls.map((c) => JSON.parse(c[0] as string));
    expect(sent.map((m) => m.type)).toEqual([
      "open_next_action", "pull_action", "close_turn", "change_round_mode",
    ]);
    expect(sent[1].payload).toEqual({ actionId: "a1" });
    expect(sent[2].payload).toEqual({ confirm: true });
    expect(sent[3].payload).toEqual({ mode: "Race" });
  });

  it("cancel_action leva só o actionId", () => {
    const { result } = renderHook(() => useMatchWs({ matchUuid: "m1", token: "t" }));
    const ws = flushConnect();
    ws.onopen?.();
    act(() => { result.current.sendCancelAction("a1"); });
    expect(JSON.parse(ws.send.mock.calls[0][0] as string)).toEqual({ type: "cancel_action", payload: { actionId: "a1" } });
  });
});

// ─── Server time, npc_added, add_npc, change_scene (Task 1) ─────────────────

describe("useMatchWs — fechamento da Fase 6", () => {
  it("repassa a hora do servidor do envelope junto com a mensagem de combate", () => {
    const onCombatMessage = vi.fn();
    renderHook(() =>
      useMatchWs({ matchUuid: "m1", token: "t", onCombatMessage }),
    );
    const ws = flushConnect();
    ws.onopen?.();
    act(() => {
      ws.emit("turn_closed", { turnId: "t1" }, { timestamp: "2026-09-20T16:44:00Z" });
    });
    expect(onCombatMessage).toHaveBeenCalledWith(
      { type: "turn_closed", payload: { turnId: "t1" } },
      Date.parse("2026-09-20T16:44:00Z"),
    );
  });

  it("sem timestamp no envelope, serverAt é undefined", () => {
    const onCombatMessage = vi.fn();
    renderHook(() =>
      useMatchWs({ matchUuid: "m1", token: "t", onCombatMessage }),
    );
    const ws = flushConnect();
    ws.onopen?.();
    act(() => { ws.emit("turn_closed", { turnId: "t1" }); });
    expect(onCombatMessage).toHaveBeenCalledWith({ type: "turn_closed", payload: { turnId: "t1" } }, undefined);
  });

  it("npc_added chama onNpcAdded com o characterId", () => {
    const onNpcAdded = vi.fn();
    renderHook(() =>
      useMatchWs({ matchUuid: "m1", token: "t", onNpcAdded }),
    );
    const ws = flushConnect();
    ws.onopen?.();
    act(() => { ws.emit("npc_added", { characterId: "npc-1" }); });
    expect(onNpcAdded).toHaveBeenCalledWith("npc-1");
  });

  it("npc_cards chega ao onNpcCards, sem ir para o combate nem gerar o aviso de tipo não tratado", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const onNpcCards = vi.fn();
    const onCombatMessage = vi.fn();
    renderHook(() => useMatchWs({ matchUuid: "m1", token: "t", onNpcCards, onCombatMessage }));
    const ws = flushConnect();
    ws.onopen?.();
    const cards = [
      { characterId: "n1", nickName: "Uvogin", avatarUrl: "https://x/a.png", masterUuid: "m" },
      { characterId: "n2", nickName: "Guarda", masterUuid: "m" },
    ];
    act(() => { ws.emit("npc_cards", { cards }); });
    expect(onNpcCards).toHaveBeenCalledWith(cards);
    expect(onCombatMessage).not.toHaveBeenCalled();
    expect(warnSpy).not.toHaveBeenCalled();
    warnSpy.mockRestore();
  });

  it("npc_cards sem lista de cards é ignorado", () => {
    const onNpcCards = vi.fn();
    renderHook(() => useMatchWs({ matchUuid: "m1", token: "t", onNpcCards }));
    const ws = flushConnect();
    ws.onopen?.();
    act(() => { ws.emit("npc_cards", {}); });
    expect(onNpcCards).not.toHaveBeenCalled();
  });

  it("master_action_enqueued chama onMasterActionEnqueued, sem ir para o combate", () => {
    const onMasterActionEnqueued = vi.fn();
    const onCombatMessage = vi.fn();
    renderHook(() =>
      useMatchWs({ matchUuid: "m1", token: "t", onMasterActionEnqueued, onCombatMessage }),
    );
    const ws = flushConnect();
    ws.onopen?.();
    act(() => { ws.emit("master_action_enqueued", { targetIds: ["c1"], move: { position: [3, 4, 0] } }); });
    expect(onMasterActionEnqueued).toHaveBeenCalledTimes(1);
    expect(onCombatMessage).not.toHaveBeenCalled();
  });

  it("routes automatic tests and normalizes empty clock lists without filling missing HP", () => {
    const onCombatMessage = vi.fn();
    renderHook(() => useMatchWs({ matchUuid: "m1", token: "t", onCombatMessage }));
    const ws = flushConnect();
    act(() => ws.onopen?.());
    const interval = { from: "2000-01-01T08:30:00", to: "2000-01-01T08:31:00" };
    const character = { characterId: "c1", hpLost: 3, dies: false };
    act(() => {
      ws.emit("automatic_tests", { tests: [{ id: "t1" }] });
      ws.emit("clock_jump_preview", { ...interval, previewId: "p", characters: [{ ...character, endingEffects: null }] });
      ws.emit("clock_rewind_question", { from: interval.to, to: interval.from, characters: null });
    });
    expect(onCombatMessage.mock.calls.map(([message]) => message)).toEqual([
      { type: "automatic_tests", payload: { tests: [{ id: "t1" }] } },
      { type: "clock_jump_preview", payload: { ...interval, previewId: "p", characters: [{ ...character, endingEffects: [] }] } },
      { type: "clock_rewind_question", payload: { from: interval.to, to: interval.from, characters: [] } },
    ]);
  });

  it("sends the add NPC and change scene payloads", () => {
    const { result } = renderHook(() =>
      useMatchWs({ matchUuid: "m1", token: "t" }),
    );
    const ws = flushConnect();
    ws.onopen?.();
    act(() => {
      result.current.sendAddNpc("npc-9");
      result.current.sendClockCommand({ type: "change_scene", payload: { category: "battle", briefInitialDescription: "Arena" } });
    });
    expect(ws.sent("add_npc")).toEqual([{ characterSheetUuid: "npc-9" }]);
    expect(ws.sent("change_scene")).toEqual([{ category: "battle", briefInitialDescription: "Arena" }]);
  });

  it("sendEditAction manda edit_action com a reação de fuga e a posição (F14)", () => {
    const { result } = renderHook(() =>
      useMatchWs({ matchUuid: "m1", token: "t" }),
    );
    const ws = flushConnect();
    ws.onopen?.();
    let sent: boolean | undefined;
    act(() => {
      sent = result.current.sendEditAction({ actionId: "r-esc", escapeLanding: { position: [5, 2, 0] } });
      result.current.sendEditAction({ actionId: "r-esc", escapeLanding: { position: null } });
    });
    expect(sent).toBe(true);
    expect(ws.sent("edit_action")).toEqual([
      { actionId: "r-esc", escapeLanding: { position: [5, 2, 0] } },
      { actionId: "r-esc", escapeLanding: { position: null } },
    ]);
  });
});

// ─── Connection lifecycle ──────────────────────────────────────────────────

describe("useMatchWs connection lifecycle", () => {
  it("opens a single socket under StrictMode's mount → unmount → mount", () => {
    renderHook(() => useMatchWs({ matchUuid: "m1", token: "t" }), {
      wrapper: StrictMode,
    });
    flushConnect();
    expect(FakeWS.instances).toHaveLength(1);
  });

  it("recycles a socket that opened but never received anything", () => {
    const { result } = renderHook(() => useMatchWs({ matchUuid: "m1", token: "t" }));
    const ws = flushConnect();
    act(() => { ws.onopen?.(); });
    act(() => { vi.advanceTimersByTime(4999); });
    expect(ws.close).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(1); });
    expect(ws.close).toHaveBeenCalledWith(4000, expect.any(String));

    act(() => { ws.onclose?.({ code: 4000 } as CloseEvent); });
    expect(result.current.status).toBe("waking");
    act(() => { vi.advanceTimersByTime(500); });
    expect(FakeWS.instances).toHaveLength(2);
  });

  it("keeps a live socket once any message arrives", () => {
    renderHook(() => useMatchWs({ matchUuid: "m1", token: "t" }));
    const ws = flushConnect();
    act(() => { ws.onopen?.(); });
    act(() => { ws.emit("room_state", {}); });
    act(() => { vi.advanceTimersByTime(10_000); });
    expect(ws.close).not.toHaveBeenCalled();
  });

  it("waits for the master while the room is not open, without giving up", () => {
    const { result } = renderHook(() => useMatchWs({ matchUuid: "m1", token: "t" }));
    for (let i = 0; i < 8; i++) {
      const ws = i === 0 ? flushConnect() : FakeWS.instances[i];
      act(() => { ws.onopen?.(); });
      act(() => { ws.emit("lobby_not_open", {}); });
      // The browser may report the TCP drop (1006) instead of the server's 4001.
      act(() => { ws.onclose?.({ code: i % 2 ? 4001 : 1006 } as CloseEvent); });
      expect(result.current.status).toBe("waiting");
      act(() => { vi.advanceTimersByTime(5000); });
    }
    expect(FakeWS.instances).toHaveLength(9);

    const ws = FakeWS.instances[8];
    act(() => { ws.onopen?.(); });
    expect(result.current.status).toBe("waiting");
    act(() => { ws.emit("room_state", {}); });
    expect(result.current.status).toBe("connected");
  });

  // B4 (contrato, `connection_replaced`): a mesma conta abriu outra conexão e o servidor ficou
  // com ela. Esta NÃO reconecta sozinha — reconectar derrubaria a outra, que reconectaria e
  // derrubaria esta, para sempre (duas abas da mesma conta na mesma partida).
  it("connection_replaced: não reconecta sozinho, nem é erro de envio; reconnect() retoma", () => {
    const onWsError = vi.fn();
    const { result } = renderHook(() => useMatchWs({ matchUuid: "m1", token: "t", onWsError }));
    const ws = flushConnect();
    act(() => { ws.onopen?.(); });
    act(() => { ws.emit("error", { code: "connection_replaced", message: "this account connected again elsewhere" }); });
    act(() => { ws.onclose?.({ code: 1006 } as CloseEvent); });
    act(() => { vi.advanceTimersByTime(60_000); });

    expect(FakeWS.instances).toHaveLength(1);
    expect(result.current.status).toBe("replaced");
    expect(onWsError).not.toHaveBeenCalled();

    act(() => { result.current.reconnect(); });
    flushConnect(1);
    expect(FakeWS.instances).toHaveLength(2);
  });

  // Task 2: o servidor avisa, ao conectar, que a sala não conseguiu carregar o tabuleiro. Não
  // responde a nada que a aba enviou (sem toast) e a conexão continua aberta.
  it("board_unavailable: chama onBoardUnavailable, não onWsError, e a conexão segue", () => {
    const onWsError = vi.fn();
    const onBoardUnavailable = vi.fn();
    const { result } = renderHook(() => useMatchWs({ matchUuid: "m1", token: "t", onWsError, onBoardUnavailable }));
    const ws = flushConnect();
    act(() => { ws.onopen?.(); });
    act(() => { ws.emit("error", { code: "board_unavailable", message: "the match board could not be loaded; reconnect to try again" }); });

    expect(onBoardUnavailable).toHaveBeenCalledTimes(1);
    expect(onWsError).not.toHaveBeenCalled();
    expect(result.current.status).toBe("connected");
  });

  it("reconnect() opens a fresh socket after giving up", () => {
    const { result } = renderHook(() => useMatchWs({ matchUuid: "m1", token: "t" }));
    const ws = flushConnect();
    act(() => { ws.onopen?.(); });
    act(() => { ws.onclose?.({ code: 1000 } as CloseEvent); });
    expect(result.current.status).toBe("disconnected");

    act(() => { result.current.reconnect(); });
    flushConnect(1);
    expect(FakeWS.instances).toHaveLength(2);
    expect(result.current.status).toBe("connecting");
  });

  it("a 1006 close goes to waking and retries in 500 ms", () => {
    const { result } = renderHook(() => useMatchWs({ matchUuid: "m1", token: "t" }));
    const ws = flushConnect();
    act(() => { ws.onclose?.({ code: 1006 } as CloseEvent); });
    expect(result.current.status).toBe("waking");
    act(() => { vi.advanceTimersByTime(499); });
    expect(FakeWS.instances).toHaveLength(1);
    act(() => { vi.advanceTimersByTime(1); });
    expect(FakeWS.instances).toHaveLength(2);
  });

  it("failures for 180 s go to disconnected, and reconnect() reopens", () => {
    const { result } = renderHook(() => useMatchWs({ matchUuid: "m1", token: "t" }));
    let ws = flushConnect();
    let guard = 0;
    const status = (): string => result.current.status;
    while (status() !== "disconnected" && guard++ < 200) {
      act(() => { ws.onclose?.({ code: 1006 } as CloseEvent); });
      if (status() === "disconnected") break;
      expect(status()).toBe("waking");
      act(() => { vi.advanceTimersByTime(5000); });
      ws = FakeWS.instances[FakeWS.instances.length - 1];
    }
    expect(result.current.status).toBe("disconnected");
    // Bem mais que as 5 tentativas de antes: foi a janela de tempo que esgotou.
    expect(FakeWS.instances.length).toBeGreaterThan(20);

    const before = FakeWS.instances.length;
    act(() => { result.current.reconnect(); });
    flushConnect(before);
    expect(FakeWS.instances).toHaveLength(before + 1);
  });

  it("a received message resets the window", () => {
    const { result } = renderHook(() => useMatchWs({ matchUuid: "m1", token: "t" }));
    let ws = flushConnect();
    // Quase esgota a janela com falhas.
    for (let t = 0; t < 170_000; t += 5000) {
      act(() => { ws.onclose?.({ code: 1006 } as CloseEvent); });
      act(() => { vi.advanceTimersByTime(5000); });
      ws = FakeWS.instances[FakeWS.instances.length - 1];
    }
    act(() => { ws.onopen?.(); });
    act(() => { ws.emit("room_state", {}); });
    // Uma queda muito depois ganha janela nova (3 min), não a velha quase vencida.
    act(() => { vi.advanceTimersByTime(60_000); });
    act(() => { ws.onclose?.({ code: 1006 } as CloseEvent); });
    expect(result.current.status).toBe("waking");
    for (let i = 0; i < 20; i++) {
      act(() => { vi.advanceTimersByTime(5000); });
      ws = FakeWS.instances[FakeWS.instances.length - 1];
      act(() => { ws.onclose?.({ code: 1006 } as CloseEvent); });
    }
    expect(result.current.status).toBe("waking");
  });

  it("1000 and 1001 go straight to disconnected", () => {
    const { result } = renderHook(() => useMatchWs({ matchUuid: "m1", token: "t" }));
    const ws = flushConnect();
    act(() => { ws.onclose?.({ code: 1001 } as CloseEvent); });
    expect(result.current.status).toBe("disconnected");
  });

  it("waiting does not spend the window: after 4 min waiting for the master, a drop still retries", () => {
    const { result } = renderHook(() => useMatchWs({ matchUuid: "m1", token: "t" }));
    let ws = flushConnect();
    for (let t = 0; t < 240_000; t += 5000) {
      act(() => { ws.onopen?.(); });
      act(() => { ws.emit("lobby_not_open", {}); });
      act(() => { ws.onclose?.({ code: 4001 } as CloseEvent); });
      expect(result.current.status).toBe("waiting");
      act(() => { vi.advanceTimersByTime(5000); });
      ws = FakeWS.instances[FakeWS.instances.length - 1];
    }
    act(() => { ws.onclose?.({ code: 1006 } as CloseEvent); });
    expect(result.current.status).toBe("waking");
  });
});

describe("useMatchWs: story clock", () => {
  it("close code 4002 ends the session without reconnecting", () => {
    const { result } = renderHook(() => useMatchWs({ matchUuid: "m1", token: "t" }));
    const ws = flushConnect();
    act(() => { ws.onopen?.(); });
    act(() => { ws.onclose?.({ code: 4002, reason: "match ended" } as CloseEvent); });
    expect(result.current.status).toBe("ended");
    act(() => { vi.advanceTimersByTime(60_000); });
    expect(FakeWS.instances).toHaveLength(1);
  });

  it("forwards clock_changed, combat_summary and match_ended as combat messages", () => {
    const onCombatMessage = vi.fn();
    renderHook(() => useMatchWs({ matchUuid: "m1", token: "t", onCombatMessage }));
    const ws = flushConnect();
    act(() => { ws.onopen?.(); });
    act(() => {
      ws.emit("clock_changed", { clock: { storyAt: null, running: false, limitAt: null, limitReason: "", seq: 1 }, change: { kind: "start" } });
      ws.emit("combat_summary", { sceneId: "s" });
      ws.emit("match_ended", { matchId: "m" });
    });
    expect(onCombatMessage.mock.calls.map(([m]) => m.type)).toEqual(["clock_changed", "combat_summary", "match_ended"]);
  });

  it("forwards status_effects_updated to the combat callback", () => {
    const onCombatMessage = vi.fn();
    renderHook(() => useMatchWs({ matchUuid: "m1", token: "t", onCombatMessage }));
    const ws = flushConnect();
    act(() => { ws.onopen?.(); });
    act(() => { ws.emit("status_effects_updated", { characterId: "c1", statusEffects: null }); });
    expect(onCombatMessage).toHaveBeenCalledTimes(1);
    expect(onCombatMessage.mock.calls[0][0]).toEqual({
      type: "status_effects_updated",
      payload: { characterId: "c1", statusEffects: [] },
    });
  });
});

describe("useMatchWs — status effects (F4)", () => {
  it("sends apply/edit/remove with the exact payload", () => {
    const { result } = renderHook(() => useMatchWs({ matchUuid: "m1", token: "t" }));
    const ws = flushConnect();
    ws.onopen?.();
    const apply = { characterIds: ["c1"], kind: "stunned" as const, params: { points: 2 }, visibility: { mode: "owner" as const } };
    const edit = { statusEffectId: "s1", alias: "", visibility: { mode: "players" as const, playerIds: ["u1"] } };
    const remove = { statusEffectId: "s1", restoreCancelledActions: true };
    let sent: boolean[] = [];
    act(() => {
      sent = [
        result.current.sendApplyStatusEffect(apply),
        result.current.sendEditStatusEffect(edit),
        result.current.sendRemoveStatusEffect(remove),
      ];
    });
    expect(sent).toEqual([true, true, true]);
    expect(ws.sent("apply_status_effect")).toEqual([apply]);
    expect(ws.sent("edit_status_effect")).toEqual([edit]);
    expect(ws.sent("remove_status_effect")).toEqual([remove]);
  });

  it.each([
    ["apply_status_effect", (r: ReturnType<typeof useMatchWs>) => r.sendApplyStatusEffect({ characterIds: ["c1"], kind: "prone", params: {} })],
    ["edit_status_effect", (r: ReturnType<typeof useMatchWs>) => r.sendEditStatusEffect({ statusEffectId: "s1" })],
    ["remove_status_effect", (r: ReturnType<typeof useMatchWs>) => r.sendRemoveStatusEffect({ statusEffectId: "s1" })],
  ])("attributes the next error to %s", (type, send) => {
    const onWsError = vi.fn();
    const { result } = renderHook(() => useMatchWs({ matchUuid: "m1", token: "t", onWsError }));
    const ws = flushConnect();
    ws.onopen?.();
    act(() => { send(result.current); });
    act(() => { ws.emit("error", { code: "status_effect_invalid", message: "x" }); });
    expect(onWsError).toHaveBeenCalledWith({ code: "status_effect_invalid", message: "x", sentType: type });
  });

  it("passes characterIds of status_effect_exists to onWsError", () => {
    const onWsError = vi.fn();
    const { result } = renderHook(() => useMatchWs({ matchUuid: "m1", token: "t", onWsError }));
    const ws = flushConnect();
    ws.onopen?.();
    act(() => { result.current.sendApplyStatusEffect({ characterIds: ["c1", "c2"], kind: "prone", params: {} }); });
    act(() => { ws.emit("error", { code: "status_effect_exists", message: "m", characterIds: ["c2"] }); });
    expect(onWsError).toHaveBeenCalledWith({
      code: "status_effect_exists", message: "m", sentType: "apply_status_effect", characterIds: ["c2"],
    });
  });

  it("routes action_restored and reaction_restored to the combat reducer", () => {
    const onCombatMessage = vi.fn();
    renderHook(() => useMatchWs({ matchUuid: "m1", token: "t", onCombatMessage }));
    const ws = flushConnect();
    ws.onopen?.();
    const restored = { actionId: "a1", action: { uuid: "a1" } };
    const reaction = { turnId: "t", reactionId: "r1", actorId: "x", reactionKind: "dodge", consumedActionIds: [] };
    act(() => {
      ws.emit("action_restored", restored);
      ws.emit("reaction_restored", reaction);
    });
    expect(onCombatMessage.mock.calls.map((c) => c[0])).toEqual([
      { type: "action_restored", payload: restored },
      { type: "reaction_restored", payload: reaction },
    ]);
  });
});

it("rejects stale snapshots and deltas after a round trip and sends the current revision", () => {
  const onMapFullState = vi.fn(), onPieceRemoved = vi.fn();
  const { result } = renderHook(() => useMatchWs({ matchUuid: "m", token: "t", onMapFullState, onPieceRemoved }));
  const ws = flushConnect();
  act(() => {
    for (const [mapUuid, mapRevision] of [["a", 0], ["b", 1], ["a", 2], ["b", 1]]) {
      ws.emit("map_full_state", { mapUuid, mapRevision, pieces: [], bg: null });
    }
    ws.emit("piece_removed", { pieceId: "p" }, { mapRevision: 1 });
    result.current.sendWatchPieceView("p");
  });
  expect(onMapFullState.mock.calls.map(([s]) => s.mapRevision)).toEqual([0, 1, 2]);
  expect(onPieceRemoved).not.toHaveBeenCalled();
  expect(JSON.parse(ws.send.mock.calls[0][0]).mapRevision).toBe(2);
});
