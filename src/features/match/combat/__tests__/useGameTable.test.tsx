// O fio que faz a mesa desenhar só com a grade e o fundo do TABULEIRO da partida: o `map` que
// `useGameTable` devolve às páginas só existe depois do `map_full_state`; até lá a mesa espera
// (`boardPending`) em vez de desenhar o mapa da campanha.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { http, HttpResponse } from "msw";
import { act, screen } from "@testing-library/react";
import { server } from "../../../../test/server";
import { renderWithProviders } from "../../../../test/render";
import { matchApiFixture } from "../../../../test/fixtures/match";
import { mapApiFixture } from "../../../../test/fixtures/map";
import { installFakeWebSocket, waitForSocket } from "../../../../test/fakeWebSocket";
import { useGameTable } from "../useGameTable";

const baseUrl = "http://localhost:5000";

function Probe() {
  const game = useGameTable({
    token: "fake-jwt-token", matchId: "match-1", declaredSource: "queue", actorId: undefined,
  });
  if (!game.map) return <div data-testid="probe" data-pending={String(game.boardPending)}>loading</div>;
  return (
    <div data-testid="probe" data-map={game.map.id} data-cell-size={game.map.grid.cellSize} data-bg={game.map.bg?.url ?? "null"} />
  );
}

beforeEach(() => {
  installFakeWebSocket();
  server.use(
    http.get(`${baseUrl}/matches/:id`, () => HttpResponse.json({ match: matchApiFixture })),
    http.get(`${baseUrl}/matches/:id/map`, () =>
      HttpResponse.json({ matchMap: { matchUuid: "match-1", mapUuid: "map-1", attachedAt: "2026-06-04T00:00:00Z" } }),
    ),
    http.get(`${baseUrl}/maps/:id`, () =>
      HttpResponse.json({
        map: { ...mapApiFixture, bg: { url: "rest.png", x: 0, y: 0, width: 1, height: 1, rotation: 0, opacity: 1 } },
      }),
    ),
    http.get(`${baseUrl}/matches/:id/participants`, () => HttpResponse.json({ participants: [] })),
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("useGameTable — mapa da mesa", () => {
  it("espera o tabuleiro — nunca o mapa da campanha — e depois desenha a grade e o fundo dele", async () => {
    renderWithProviders(<Probe />);
    const ws = await waitForSocket();
    act(() => ws.onopen?.());
    // O mapa REST (64px, rest.png) carregou, mas o tabuleiro não chegou: nada para desenhar.
    await vi.waitFor(() => expect(screen.getByTestId("probe")).toHaveAttribute("data-pending", "true"));
    expect(screen.getByTestId("probe")).not.toHaveAttribute("data-cell-size");

    act(() =>
      ws.emit("map_full_state", {
        pieces: [], walls: [], visiblePolygons: [], fogMode: "explored",
        grid: { kind: "square", cols: 8, rows: 8, cellSize: 40, skewRatio: 1, rotation: 0, color: "#000", opacity: 0.5, lineStyle: "solid" },
        bg: null,
      }),
    );
    expect(screen.getByTestId("probe")).toHaveAttribute("data-cell-size", "40");
    expect(screen.getByTestId("probe")).toHaveAttribute("data-bg", "null");
  });

  it("sem mapa anexado não fica esperando tabuleiro nenhum", async () => {
    server.use(http.get(`${baseUrl}/matches/:id/map`, () => new HttpResponse(null, { status: 204 })));
    renderWithProviders(<Probe />);
    const ws = await waitForSocket();
    act(() => ws.onopen?.());
    await vi.waitFor(() => expect(screen.getByTestId("probe")).toHaveAttribute("data-pending", "false"));
  });
});

describe("useGameTable — stacked moves", () => {
  const grid = { kind: "square", cols: 8, rows: 8, cellSize: 40, skewRatio: 1, rotation: 0, color: "#000", opacity: 0.5, lineStyle: "solid" };
  let game: ReturnType<typeof useGameTable> | undefined;
  function GameProbe() {
    game = useGameTable({ token: "fake-jwt-token", matchId: "match-1", declaredSource: "ownQueue", actorId: "c1" });
    return null;
  }
  const move = (col: number) => ({
    actorId: "c1", move: { category: "Dash" as const, position: [col, 0, 0] as [number, number, number] },
  });

  it("a stacked ghost starts at its predecessor's destination, and a move back to the piece is not dismissed as arrived", async () => {
    renderWithProviders(<GameProbe />);
    const ws = await waitForSocket();
    act(() => ws.onopen?.());
    act(() =>
      ws.emit("map_full_state", {
        pieces: [{ pieceId: "p1", characterId: "c1", slot: { kind: "square", col: 0, row: 0 } }],
        walls: [], visiblePolygons: [], fogMode: "live", grid, bg: null,
      }),
    );
    act(() => { game!.combat.send.enqueueAction(move(3)); });
    act(() => ws.emit("action_enqueued", { actionId: "a1" }));
    // A próxima composição parte do fim da cadeia.
    expect(game!.composer.preview).toBeUndefined();
    act(() => game!.composer.onSlotTap({ kind: "square", col: 5, row: 0 }));
    expect(game!.composer.preview?.from).toEqual({ kind: "square", col: 3, row: 0 });

    act(() => { game!.combat.send.enqueueAction(move(0)); }); // volta para onde a peça está
    act(() => ws.emit("action_enqueued", { actionId: "a2" }));
    expect(game!.combat.state.declared.map((d) => d.id)).toEqual(["a1", "a2"]);
    expect(game!.ghosts).toEqual([
      { from: [0, 0, 0], to: [3, 0, 0] },
      { from: [3, 0, 0], to: [0, 0, 0] },
    ]);
  });
});

describe("useGameTable — own escape square", () => {
  const grid = { kind: "square", cols: 8, rows: 8, cellSize: 40, skewRatio: 1, rotation: 0, color: "#000", opacity: 0.5, lineStyle: "solid" };
  let game: ReturnType<typeof useGameTable> | undefined;
  function GameProbe() {
    game = useGameTable({ token: "fake-jwt-token", matchId: "match-1", declaredSource: "ownQueue", actorId: "c1" });
    return null;
  }
  async function mountOpenTurn() {
    renderWithProviders(<GameProbe />);
    const ws = await waitForSocket();
    act(() => ws.onopen?.());
    act(() => ws.emit("map_full_state", {
      pieces: [{ pieceId: "p1", characterId: "c1", slot: { kind: "square", col: 1, row: 1 } }],
      walls: [], visiblePolygons: [], fogMode: "live", grid, bg: null,
    }));
    act(() => ws.emit("turn_opened", {
      turnId: "t1", actorId: "npc1", actionId: "a1", actionType: "",
      action: { uuid: "a1", actorId: "npc1", reactionKind: "", targetId: ["c1"], attack: {} },
    }));
    return ws;
  }
  const escape = (reactionKind: "escape" | "escapeGuard" | "closedEscape" = "escape", position: [number, number, number] = [3, 1, 0]) =>
    act(() => {
      game!.combat.send.attachReaction({
        actorId: "c1", reactToId: "a1", reactionKind, dodge: {},
        move: { category: reactionKind === "closedEscape" ? "Shift" : "Dash", position },
      }, "t1");
    });
  const attachedAck = { turnId: "t1", reactionId: "r1", actorId: "c1", consumedActionIds: [] };
  const declaredGhost = [{ from: [1, 1, 0], to: [3, 1, 0] }];

  it.each(["escape", "escapeGuard", "closedEscape"] as const)("%s is marked from the piece as soon as it is sent", async (kind) => {
    const ws = await mountOpenTurn();
    escape(kind);
    expect(game!.ghosts).toEqual(declaredGhost);
    act(() => ws.emit("reaction_attached", attachedAck));
    expect(game!.ghosts).toEqual(declaredGhost);
  });

  it("the opened reaction takes over with its own square, a single ghost, until the turn closes", async () => {
    const ws = await mountOpenTurn();
    escape();
    act(() => ws.emit("reaction_attached", attachedAck));
    act(() => ws.emit("reaction_opened", {
      turnId: "t1", reactionId: "r1",
      reaction: { uuid: "r1", actorId: "c1", reactionKind: "escape", move: { category: "Dash", position: [5, 5, 0] } },
    }));
    expect(game!.ghosts).toEqual([{ from: [1, 1, 0], to: [5, 5, 0] }]);
    act(() => ws.emit("turn_closed", { turnId: "t1" }));
    expect(game!.ghosts).toEqual([]);
  });

  it("survives an opened reaction without a square", async () => {
    const ws = await mountOpenTurn();
    act(() => ws.emit("reaction_opened", {
      turnId: "t1", reactionId: "r1",
      reaction: { uuid: "r1", actorId: "c1", reactionKind: "dodge", dodge: {} },
    }));
    escape();
    expect(game!.ghosts).toEqual(declaredGhost);
  });

  it("goes when the turn closes unopened", async () => {
    const ws = await mountOpenTurn();
    escape();
    act(() => ws.emit("turn_closed", { turnId: "t1" }));
    expect(game!.ghosts).toEqual([]);
  });

  it("goes when the server refuses the send", async () => {
    const ws = await mountOpenTurn();
    escape();
    act(() => ws.emit("error", { code: "game_error", message: "x", sentType: "attach_reaction" }));
    expect(game!.ghosts).toEqual([]);
  });

  it("follows a newer reaction: another square replaces it, no square removes it", async () => {
    await mountOpenTurn();
    escape();
    escape("escape", [4, 4, 0]);
    expect(game!.ghosts).toEqual([{ from: [1, 1, 0], to: [4, 4, 0] }]);
    act(() => {
      game!.combat.send.attachReaction({ actorId: "c1", reactToId: "a1", reactionKind: "dodge", dodge: {} }, "t1");
    });
    expect(game!.ghosts).toEqual([]);
  });

  it("goes when the piece leaves this player's board", async () => {
    const ws = await mountOpenTurn();
    escape();
    act(() => ws.emit("piece_removed", { pieceId: "p1", characterId: "c1" }));
    expect(game!.ghosts).toEqual([]);
  });

  it("gives way to where the master put a failing escape", async () => {
    const ws = await mountOpenTurn();
    escape();
    act(() => ws.emit("reaction_attached", attachedAck));
    act(() => ws.emit("resolution_updated", {
      turnId: "t1", isSettled: false, actorId: "npc1",
      pendingReactions: [{ reactionId: "r1", actorId: "c1", kind: "escape" }],
      targets: [{
        targetId: "c1", avoided: false, defended: false, dodgeTotal: 0, defenseTotal: 0, rawDamage: 0,
        defenseApplied: 0, projectedDamage: 0,
        escape: { escaped: false, movePassed: false, dodgePassed: false, awaitsMaster: false, landing: [2, 2, 0] },
      }],
    }));
    expect(game!.ghosts).toEqual([]);
  });
});

describe("useGameTable — npc cards", () => {
  let game: ReturnType<typeof useGameTable> | undefined;
  function CardsProbe() {
    game = useGameTable({ token: "fake-jwt-token", matchId: "match-1", declaredSource: "ownQueue", actorId: undefined });
    return null;
  }
  const card = (characterId: string, nickName: string, avatarUrl?: string) => ({
    characterId, nickName, masterUuid: "mu", ...(avatarUrl ? { avatarUrl } : {}),
  });

  it("starts empty and keeps the cards by character id; a new card of the same id replaces the old one", async () => {
    renderWithProviders(<CardsProbe />);
    const ws = await waitForSocket();
    act(() => ws.onopen?.());
    expect(game!.npcCards.size).toBe(0);
    act(() => ws.emit("npc_cards", { cards: [card("n1", "Uvogin"), card("n2", "Guarda")] }));
    expect(game!.npcCards.get("n1")?.nickName).toBe("Uvogin");
    expect(game!.npcCards.get("n2")?.nickName).toBe("Guarda");
    act(() => ws.emit("npc_cards", { cards: [card("n1", "Uvogin II", "https://x/a.png")] }));
    expect(game!.npcCards.get("n1")).toEqual(card("n1", "Uvogin II", "https://x/a.png"));
    expect(game!.npcCards.size).toBe(2);
  });

  it("keeps the same Map when the same cards arrive again, and across a reconnection full state", async () => {
    renderWithProviders(<CardsProbe />);
    const ws = await waitForSocket();
    act(() => ws.onopen?.());
    act(() => ws.emit("npc_cards", { cards: [card("n1", "Uvogin")] }));
    const first = game!.npcCards;
    act(() => ws.emit("npc_cards", { cards: [card("n1", "Uvogin")] }));
    expect(game!.npcCards).toBe(first);
    act(() => ws.emit("match_full_state", { roundMode: "Race" }));
    expect(game!.npcCards).toBe(first);
  });

  it("nameOf: a card names the id; without card (and unknown) it is Desconhecido, never ?", async () => {
    renderWithProviders(<CardsProbe />);
    const ws = await waitForSocket();
    act(() => ws.onopen?.());
    expect(game!.nameOf("n1")).toBe("Desconhecido");
    act(() => ws.emit("npc_cards", { cards: [card("n1", "Uvogin")] }));
    expect(game!.nameOf("n1")).toBe("Uvogin");
    expect(game!.nameOf("n2")).toBe("Desconhecido");
  });

  it("subjectOf and the map identities read the card (name and face)", async () => {
    renderWithProviders(<CardsProbe />);
    const ws = await waitForSocket();
    act(() => ws.onopen?.());
    const before = game!.pieceIdentities;
    act(() => ws.emit("npc_cards", { cards: [card("n1", "Uvogin", "https://x/a.png"), card("n2", "Guarda")] }));
    expect(game!.subjectOf("n1")).toMatchObject({ kind: "character", name: "Uvogin", avatarUrl: "https://x/a.png" });
    expect(game!.subjectOf("n2")).toMatchObject({ name: "Guarda", avatarUrl: undefined });
    expect(game!.pieceIdentities.get("n1")).toEqual({ nickName: "Uvogin", avatarUrl: "https://x/a.png" });
    expect(game!.pieceIdentities.get("n2")?.nickName).toBe("Guarda");
    expect(game!.pieceIdentities).not.toBe(before);
    const after = game!.pieceIdentities;
    act(() => ws.emit("npc_cards", { cards: [card("n1", "Uvogin", "https://x/a.png")] }));
    expect(game!.pieceIdentities).toBe(after);
  });

  it("without cards the map identities are the campaign map itself (same identity)", async () => {
    renderWithProviders(<CardsProbe />);
    const ws = await waitForSocket();
    act(() => ws.onopen?.());
    expect(game!.pieceIdentities).toBe(game!.live.npcMap);
  });
});

it("prefers the active board over the lobby attachment and clears the background", async () => {
  renderWithProviders(<Probe />);
  const ws = await waitForSocket();
  await vi.waitFor(() => expect(screen.getByTestId("probe")).toHaveAttribute("data-pending", "true"));
  act(() => ws.emit("map_full_state", { mapUuid: "b", mapRevision: 1, grid: { cellSize: 32 }, bg: null }));
  expect(screen.getByTestId("probe")).toHaveAttribute("data-map", "b");
  expect(screen.getByTestId("probe")).toHaveAttribute("data-bg", "null");
});
