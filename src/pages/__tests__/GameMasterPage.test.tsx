// src/pages/__tests__/GameMasterPage.test.tsx
import { MOTION_FALLBACK_MS, MOTION_OPEN_MS } from "../../styles/motion";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { http, HttpResponse } from "msw";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { server } from "../../test/server";
import { renderWithProviders } from "../../test/render";
import { matchApiFixture } from "../../test/fixtures/match";
import { mapApiFixture, mapWithPiecesApi } from "../../test/fixtures/map";
import { campaignWithNpcsApi, npcFixture } from "../../test/fixtures/campaign";
import { sheetApiFixture } from "../../test/fixtures/sheet";
import { headOverhang } from "../../components/templates/matchHeadGeometry";
import { SHEET_BEHIND_Z_INDEX, SHEET_SCRIM_Z_INDEX, SHEET_Z_INDEX } from "../../components/templates/MatchStageTemplate.styles";
import GameMasterPage from "../GameMasterPage";
import { useLocation } from "react-router-dom";
import { installFakeWebSocket, waitForSocket } from "../../test/fakeWebSocket";
import { mockScreen } from "../../test/mockScreen";
import type { FakeWS } from "../../test/fakeWebSocket";

const baseUrl = "http://localhost:5000";
const user = userEvent.setup();

// O primeiro teste da página (3 s sozinho) passou de 12 s com a suíte inteira disputando CPU.
vi.setConfig({ testTimeout: 20_000 });

// O canvas mede 0 no jsdom: se os botões de reação estão à vista, dizem os testes.
const { piecesOnScreen } = vi.hoisted(() => ({ piecesOnScreen: { current: false } }));
vi.mock("../../features/match/combat/usePiecesOnScreen", () => ({ default: () => piecesOnScreen.current }));

// Pixi não é coberto por teste (src/test/setup.ts mocka @pixi/react); o stub expõe um
// botão por peça e um botão de slot vazio (R13, mesmo padrão de GamePlayerPage.test.tsx).
// O viewer real é `memo`: o stub também, e conta as próprias renderizações — props instáveis
// (objeto ou função nova a cada render da página) aparecem como renderização a mais.
const { mapRenders } = vi.hoisted(() => ({ mapRenders: { current: 0 } }));
vi.mock("../../features/tactical-map/TacticalMapViewer", async () => {
  const { memo } = await import("react");
  return {
  default: memo(function MapStub(props: {
    map: { pieces: Array<{ id: string; characterId: string }>; walls?: Array<{ id: string }> };
    onWallClick?: (wall: { id: string }) => void;
    onWallLongPress?: (wall: { id: string }) => void;
    isWallTappable?: (wall: { id: string }) => boolean;
    draggablePieceIds?: Set<string>;
    onPieceSelect?: (pieceId: string) => void;
    onPieceLongPress?: (pieceId: string) => void;
    onEmptySlotClick?: (slot: { kind: "square"; col: number; row: number }, x: number, y: number) => void;
    selectedPieceId?: string | null;
    inspectedPieceId?: string | null;
    intentGhosts?: unknown[];
    intentPreview?: unknown;
    onPieceDragStart?: (pieceId: string, npc: undefined, point: { x: number; y: number }) => void;
    onPieceDragToRoster?: (pieceId: string) => void;
    onPieceMove?: (pieceId: string, slot: { kind: "square"; col: number; row: number } | { kind: "hex"; q: number; r: number }) => void;
    placingNpcId?: string | null;
    onNpcPlaced?: (slot: { kind: "square"; col: number; row: number }) => void;
    onNpcPlacementCancel?: () => void;
    fog?: unknown;
    fitInsetBottom?: number;
    onViewportTransform?: (t: { x: number; y: number; scale: number }) => void;
  }) {
    mapRenders.current += 1;
    return (
    <div
      data-testid="map-stub"
      // Final review, Important 1 (mirrors GamePlayerPage.test.tsx).
      data-draggable-piece-ids={props.draggablePieceIds ? JSON.stringify([...props.draggablePieceIds]) : "undefined"}
      // F7: whether the viewer received a live handler at all — proves onPieceLongPress/
      // onEmptySlotClick are truly omitted without an actor, not just no-op internally.
      data-has-long-press={String(!!props.onPieceLongPress)}
      data-has-empty-slot-click={String(!!props.onEmptySlotClick)}
      data-has-piece-select={String(!!props.onPieceSelect)}
      data-selected-piece-id={props.selectedPieceId ?? ""}
      data-inspected-piece-id={props.inspectedPieceId ?? ""}
      // T13/F1: o fantasma do mestre para cada ação na fila com `move` — verificado em
      // JSON porque o viewer real desenha isto no canvas Pixi, que o teste não cobre.
      data-ghosts={JSON.stringify(props.intentGhosts ?? [])}
      // F12: o pré-visualizar do destino pendente e o "pôr" do placer do lobby.
      data-intent-preview={props.intentPreview ? JSON.stringify(props.intentPreview) : ""}
      data-placing-npc-id={props.placingNpcId ?? ""}
      data-has-placement-cancel={String(!!props.onNpcPlacementCancel)}
      // O tabuleiro pelos olhos da peça: o fog que o viewer recebe ("" = sem fog).
      data-fog={props.fog ? JSON.stringify(props.fog) : ""}
      data-fit-inset-bottom={String(props.fitInsetBottom)}
    >
      {props.map.pieces.map((piece) => (
        <button
          key={piece.id}
          data-testid={`select-actor-${piece.characterId}`}
          onClick={() => props.onPieceSelect?.(piece.id)}
          onContextMenu={() => props.onPieceLongPress?.(piece.id)}
        >
          {piece.id}
        </button>
      ))}
      {/* Arrumar: arrastar a peça para fora do mapa (começo e soltura sobre a lista, como o PiecesLayer). */}
      {props.map.pieces.map((piece) => (
        <button key={`drag-${piece.id}`} data-testid={`drag-start-${piece.id}`} onClick={() => props.onPieceDragStart?.(piece.id, undefined, { x: 10, y: 20 })}>
          drag {piece.id}
        </button>
      ))}
      {props.map.pieces.map((piece) => (
        <button key={`roster-${piece.id}`} data-testid={`drag-to-roster-${piece.id}`} onClick={() => props.onPieceDragToRoster?.(piece.id)}>
          roster {piece.id}
        </button>
      ))}
      {/* F12: soltar a peça arrastada num slot vazio, como o PiecesLayer faz. */}
      {props.map.pieces.map((piece) => (
        <button
          key={`move-${piece.id}`}
          data-testid={`move-piece-${piece.id}`}
          onClick={() => props.onPieceMove?.(piece.id, { kind: "square", col: 2, row: 2 })}
        >
          move {piece.id}
        </button>
      ))}
      {props.map.pieces.map((piece) => (
        <button
          key={`move-hex-${piece.id}`}
          data-testid={`move-piece-hex-${piece.id}`}
          onClick={() => props.onPieceMove?.(piece.id, { kind: "hex", q: 2, r: -1 })}
        >
          move hex {piece.id}
        </button>
      ))}
      <button data-testid="report-viewport" onClick={() => props.onViewportTransform?.({ x: 0, y: 0, scale: 1 })}>
        report-viewport
      </button>
      <button data-testid="place-slot" onClick={() => props.onNpcPlaced?.({ kind: "square", col: 3, row: 5 })}>
        place-slot
      </button>
      <button data-testid="empty-slot" onClick={() => props.onEmptySlotClick?.({ kind: "square", col: 9, row: 9 }, 0, 0)}>
        empty-slot
      </button>
      {/* Como o WallsLayer: só a parede tocável recebe o toque. */}
      {(props.map.walls ?? []).map((wall) => (
        <button
          key={wall.id}
          data-testid={`wall-${wall.id}`}
          data-tappable={String(props.isWallTappable?.(wall) ?? true)}
          onClick={() => { if (props.isWallTappable?.(wall) ?? true) props.onWallClick?.(wall); }}
          // Segurar = clique direito, como no WallsLayer.
          onContextMenu={() => { if (props.isWallTappable?.(wall) ?? true) props.onWallLongPress?.(wall); }}
        >
          {wall.id}
        </button>
      ))}
    </div>
    );
  }),
  };
});

// A ficha de verdade, embrulhada: conta as próprias renderizações e guarda a última ficha recebida.
const { sheetRenders } = vi.hoisted(() => ({
  sheetRenders: { count: 0, last: undefined as { uuid?: string; status?: { health?: { current: number; max: number } } } | undefined },
}));
vi.mock("../../features/sheet/CharacterSheetTemplate", async (importOriginal) => {
  const original = await importOriginal<typeof import("../../features/sheet/CharacterSheetTemplate")>();
  const Real = original.default;
  return {
    ...original,
    default: function CountedSheet(props: Parameters<typeof Real>[0]) {
      sheetRenders.count += 1;
      sheetRenders.last = props.data.charSheet;
      return <Real {...props} />;
    },
  };
});

// O conteúdo do painel e do Histórico, de verdade, embrulhado: conta as próprias renderizações.
const { contentRenders } = vi.hoisted(() => ({
  contentRenders: { queue: 0, frame: 0, history: 0, characters: 0 },
}));
vi.mock("../../features/match/combat/QueuePanel", async (importOriginal) => {
  const original = await importOriginal<typeof import("../../features/match/combat/QueuePanel")>();
  const Real = original.default;
  return {
    ...original,
    default: function CountedQueue(props: Parameters<typeof Real>[0]) {
      contentRenders.queue += 1;
      return <Real {...props} />;
    },
  };
});
vi.mock("../../features/match/combat/ActionPanelFrame", async (importOriginal) => {
  const original = await importOriginal<typeof import("../../features/match/combat/ActionPanelFrame")>();
  const Real = original.default;
  return {
    ...original,
    default: function CountedFrame(props: Parameters<typeof Real>[0]) {
      contentRenders.frame += 1;
      return <Real {...props} />;
    },
  };
});
// O histórico real é `memo`: o embrulho também (a mesma comparação rasa), e conta as próprias renderizações.
vi.mock("../../features/match/combat/EventStream", async (importOriginal) => {
  const { memo } = await import("react");
  const original = await importOriginal<typeof import("../../features/match/combat/EventStream")>();
  const Real = original.default;
  return {
    ...original,
    default: memo(function CountedHistory(props: Parameters<typeof Real>[0]) {
      contentRenders.history += 1;
      return <Real {...props} />;
    }),
  };
});
vi.mock("../../components/organisms/CharactersSidebar", async (importOriginal) => {
  const original = await importOriginal<typeof import("../../components/organisms/CharactersSidebar")>();
  const Real = original.default;
  return {
    ...original,
    default: function CountedCharacters(props: Parameters<typeof Real>[0]) {
      contentRenders.characters += 1;
      return <Real {...props} />;
    },
  };
});

// A medida também conta as renderizações da página (o primeiro gancho dela e do molde do palco).
const { pageRenders } = vi.hoisted(() => ({ pageRenders: { current: 0 } }));
vi.mock("../../hooks/useResizeObserver", () => ({
  useResizeObserver: () => {
    pageRenders.current += 1;
    return { width: 800, height: 600 };
  },
}));

// Mesmo socket falso de GamePlayerPage.test.tsx/useMatchCombat.test.ts.

const participantsFixture = [
  {
    uuid: "participant-1",
    joinedAt: "2026-06-01T00:00:00Z",
    characterSheet: {
      uuid: "c1",
      playerUuid: "user-2",
      masterUuid: "user-1",
      campaignUuid: "campaign-1",
      nickName: "Gon",
      createdAt: "2026-06-01T00:00:00Z",
      updatedAt: "2026-06-01T00:00:00Z",
      private: {
        fullName: "Gon Freecss",
        alignment: "Neutral",
        characterClass: "Especialista",
        birthday: "1999-05-05",
        categoryName: "Emissor",
        level: 1,
        points: 0,
        currExp: 0,
        nextLvlBaseExp: 100,
        talentLvl: 1,
        physicalsLvl: 1,
        mentalsLvl: 1,
        spiritualsLvl: 1,
        skillsLvl: 1,
        stamina: { min: 0, current: 10, max: 10 },
        health: { min: 0, current: 18, max: 20 },
      },
    },
  },
  {
    uuid: "participant-2",
    joinedAt: "2026-06-01T00:00:00Z",
    characterSheet: {
      uuid: "npc1",
      playerUuid: null,
      masterUuid: "user-1",
      campaignUuid: "campaign-1",
      nickName: "Capanga",
      createdAt: "2026-06-01T00:00:00Z",
      updatedAt: "2026-06-01T00:00:00Z",
      private: {
        fullName: "Capanga Anônimo",
        alignment: "Neutral",
        characterClass: "Especialista",
        birthday: "1990-01-01",
        categoryName: "Manipulador",
        level: 1,
        points: 0,
        currExp: 0,
        nextLvlBaseExp: 100,
        talentLvl: 1,
        physicalsLvl: 1,
        mentalsLvl: 1,
        spiritualsLvl: 1,
        skillsLvl: 1,
        stamina: { min: 0, current: 5, max: 5 },
        health: { min: 0, current: 10, max: 10 },
      },
    },
  },
];

const piecesFixture = [
  { id: "piece-c1", characterId: "c1", coord: { slot: { kind: "square", col: 1, row: 1 }, z: 0 }, visible: true },
  { id: "piece-npc1", characterId: "npc1", coord: { slot: { kind: "square", col: 4, row: 4 }, z: 0 }, visible: true },
];

/**
 * O tabuleiro da partida chega como o servidor manda em todo registro com mapa anexado: num
 * `map_full_state` (F13) — peças, paredes, grade e fundo. Do mapa do REST não vem geometria.
 */
function openWithServerBoard(
  ws: FakeWS,
  pieces: typeof piecesFixture = piecesFixture,
  walls: unknown[] = [],
  grid: unknown = mapApiFixture.grid,
) {
  act(() => {
    ws.onopen?.();
    ws.emit("map_full_state", {
      pieces: pieces.map((p) => ({ pieceId: p.id, slot: p.coord.slot, characterId: p.characterId, visible: p.visible })),
      walls,
      visiblePolygons: [],
      fogMode: "explored",
      grid,
      bg: null,
    });
  });
}

/** "Nova cena" e "Encerrar partida" moram na aba Partida do painel do mestre. */
async function openPartida() {
  await user.click(railButton("Partida"));
}


// Tamanhos de tela: o jsdom é um celular em pé; os outros são simulados por matchMedia
// (`mockScreen`, com a orientação tirada das medidas).
const originalMatchMedia = window.matchMedia;

/** A aba do Histórico (a coluna/gaveta da direita), não o item de mesmo nome da navegação. */
function asideTab(name: string) {
  return within(screen.getByTestId("match-aside")).getByRole("button", { name });
}

/** Um item da navegação (o rodapé/coluna), não o botão de mesmo nome da aba do Histórico. */
function railButton(name: string | RegExp) {
  const found = screen.getAllByRole("button", { name }).find((b) => !b.closest('[data-testid="match-aside"]'));
  if (!found) throw new Error(`rail button ${String(name)} not found`);
  return found;
}

function renderMasterPage() {
  return renderWithProviders(<GameMasterPage token="fake-jwt-token" matchId="match-1" />);
}

beforeEach(() => {
  installFakeWebSocket();

  server.use(
    http.get(`${baseUrl}/matches/:id`, () => HttpResponse.json({ match: matchApiFixture })),
    http.get(`${baseUrl}/matches/:id/map`, () =>
      HttpResponse.json({
        matchMap: { matchUuid: "match-1", mapUuid: "map-1", attachedAt: "2026-06-04T00:00:00Z" },
      }),
    ),
    http.get(`${baseUrl}/maps/:id`, () => HttpResponse.json({ map: mapWithPiecesApi(piecesFixture as never) })),
    http.get(`${baseUrl}/matches/:id/participants`, () =>
      HttpResponse.json({ participants: participantsFixture }),
    ),
    http.get(`${baseUrl}/charactersheets/:id/combat-catalogue`, () =>
      HttpResponse.json({
        weapons: [{ name: "Fist", dice: [6, 6, 4], flatDamage: 0, defenseBonus: 0, proficiencyLevel: 0 }],
        skills: ["Force"],
      }),
    ),
  );
});

afterEach(() => {
  window.matchMedia = originalMatchMedia;
  piecesOnScreen.current = false;
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("GameMasterPage", () => {
  // F13: as peças vêm só do servidor. O mapa da campanha (REST) tem duas peças; o tabuleiro
  // da partida pode ter outras — ou nenhuma: o registro traz o `map_full_state` mesmo assim.
  describe("o tabuleiro é do servidor (F13)", () => {
    it("antes do tabuleiro chegar espera — não desenha o mapa da campanha", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      act(() => ws.onopen?.());
      await screen.findByText("Carregando o tabuleiro…");
      expect(screen.queryByTestId("map-stub")).not.toBeInTheDocument();
      expect(screen.queryByText(/Nenhum mapa anexado/)).not.toBeInTheDocument();

      openWithServerBoard(ws, []);
      await screen.findByTestId("map-stub");
      expect(screen.queryByText("Carregando o tabuleiro…")).not.toBeInTheDocument();
    });

    it("board_unavailable: avisa a falha em vez de ficar carregando", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      act(() => ws.onopen?.());
      act(() => ws.emit("error", { code: "board_unavailable", message: "the match board could not be loaded; reconnect to try again" }));
      await screen.findByText("Não foi possível carregar o tabuleiro da partida. Atualize a página para tentar de novo.");
      expect(screen.queryByText("Carregando o tabuleiro…")).not.toBeInTheDocument();
    });

    it("o tabuleiro chegou e o REST do mapa falhou: desenha mesmo assim", async () => {
      server.use(http.get(`${baseUrl}/maps/:id`, () => new HttpResponse(null, { status: 500 })));
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws, []);
      await screen.findByTestId("map-stub");
    });

    it("tabuleiro vazio no servidor: não desenha as peças do REST nem manda map_state_sync", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws, []);
      await screen.findByTestId("map-stub");
      act(() => ws.emit("match_full_state", { roundMode: "", bars: { seq: 0, prices: null, characters: null, order: null } }));

      expect(ws.sent("map_state_sync")).toEqual([]);
      expect(screen.queryByTestId("select-actor-c1")).not.toBeInTheDocument();
      expect(screen.queryByTestId("select-actor-npc1")).not.toBeInTheDocument();
    });

    it("desenha as peças do map_full_state, não as do mapa da campanha", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      act(() => ws.onopen?.());
      act(() =>
        ws.emit("map_full_state", {
          pieces: [{ pieceId: "server-piece", slot: { kind: "square", col: 7, row: 2 }, characterId: "c1" }],
          walls: [], visiblePolygons: [], fogMode: "explored", grid: mapApiFixture.grid, bg: null,
        }),
      );
      await screen.findByTestId("map-stub");

      expect(screen.getByTestId("select-actor-c1")).toHaveTextContent("server-piece");
      expect(screen.queryByTestId("select-actor-npc1")).not.toBeInTheDocument();
    });
  });

  it("keeps the master panel open on a portrait phone with Fila first", async () => {
    renderMasterPage();
    const ws = await waitForSocket();
    openWithServerBoard(ws);
    await screen.findByTestId("map-stub");
    expect(screen.getByTestId("match-panel")).toHaveAttribute("data-open", "true");
    expect(screen.queryByTestId("panel-scrim")).not.toBeInTheDocument();
    expect(railButton(/^Fila/)).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Abrir próxima" })).toBeInTheDocument();
    // Tocar no item ativo não fecha nada: o painel do mestre é fixo.
    await user.click(railButton(/^Fila/));
    expect(screen.getByTestId("match-panel")).toHaveAttribute("data-open", "true");
    expect(screen.queryByTestId("queue-open")).not.toBeInTheDocument();
  });

  it("lists Fila, Ficha, Agir and Partida in the phone navigation, without Personagens", async () => {
    renderMasterPage();
    const ws = await waitForSocket();
    openWithServerBoard(ws);
    const items = Array.from(railButton(/^Fila/).parentElement!.querySelectorAll("button"));
    const labels = ["Fila", "Ficha", "Agir", "Partida"];
    const icons = ["☰", "📜", "⚔", "🎲"];
    expect(items).toHaveLength(4);
    items.forEach((b, i) => {
      expect(b.textContent).toContain(labels[i]);
      expect(b.textContent).toContain(icons[i]);
    });
  });

  it("keeps the characters list reachable only through the Histórico Personagens tab", async () => {
    renderMasterPage();
    const ws = await waitForSocket();
    openWithServerBoard(ws);
    expect(screen.queryByRole("button", { name: "Personagens" })).not.toBeInTheDocument();
    await user.click(await screen.findByRole("button", { name: "Ver histórico" }));
    await user.click(asideTab("Personagens"));
    const aside = screen.getByTestId("match-aside");
    expect(await within(aside).findByTestId("character-row-c1")).toBeInTheDocument();
    expect(within(screen.getByTestId("match-panel")).queryByTestId("character-row-c1")).not.toBeInTheDocument();
  });

  describe("the sheet of the master", () => {
    const zone = () => screen.getByTestId("match-sheet-zone");
    let requested: string[] = [];
    beforeEach(() => {
      requested = [];
      server.use(
        http.get(`${baseUrl}/charactersheets/:id`, ({ params }) => {
          requested.push(String(params.id));
          return HttpResponse.json({ characterSheet: { uuid: params.id } });
        }),
      );
    });

    it("opens the sheet on the last touched piece", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      expect(zone()).toHaveAttribute("data-open", "false");
      act(() => screen.getByTestId("select-actor-c1").click());
      await user.click(railButton("Ficha"));
      expect(zone()).toHaveAttribute("data-open", "true");
      expect(await within(zone()).findByTestId("match-sheet")).toBeInTheDocument();
      expect(requested).toContain("c1");
      expect(railButton("Ficha")).toHaveAttribute("aria-pressed", "true");
      // Tocar de novo fecha.
      await user.click(railButton("Ficha"));
      expect(zone()).toHaveAttribute("data-open", "false");
    });

    it("closes the sheet with the X of the sheet", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      act(() => screen.getByTestId("select-actor-c1").click());
      await user.click(railButton("Ficha"));
      await user.click(screen.getByRole("button", { name: "Fechar a ficha" }));
      expect(zone()).toHaveAttribute("data-open", "false");
      expect(railButton("Ficha")).toHaveFocus();
    });

    it("waits for a piece when Ficha is tapped with nothing touched", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      await user.click(railButton("Ficha"));
      expect(zone()).toHaveAttribute("data-open", "false");
      expect(railButton("Ficha")).toHaveAttribute("aria-pressed", "true");
      expect(screen.getByText("Toque numa peça para ver a ficha.")).toBeInTheDocument();
      expect(screen.queryByText("Toque num NPC para agir por ele.")).not.toBeInTheDocument();

      act(() => screen.getByTestId("select-actor-npc1").click());
      expect(zone()).toHaveAttribute("data-open", "true");
      expect(await within(zone()).findByTestId("match-sheet")).toBeInTheDocument();
      expect(requested).toContain("npc1");
      // Só abriu a ficha: não escolheu o NPC como ator.
      expect(screen.getByTestId("map-stub")).toHaveAttribute("data-selected-piece-id", "");
      expect(screen.queryByText("Toque numa peça para ver a ficha.")).not.toBeInTheDocument();
    });

    it("gives up waiting when the empty map is tapped", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      await user.click(railButton("Ficha"));
      expect(screen.getByTestId("map-stub")).toHaveAttribute("data-has-empty-slot-click", "true");
      act(() => screen.getByTestId("empty-slot").click());
      expect(railButton("Ficha")).toHaveAttribute("aria-pressed", "false");
      expect(screen.queryByText("Toque numa peça para ver a ficha.")).not.toBeInTheDocument();
      // Sem espera, sem ator: o slot volta a não ter handler.
      expect(screen.getByTestId("map-stub")).toHaveAttribute("data-has-empty-slot-click", "false");
    });

    it("gives up waiting on a wall tap, on Ficha again and on another rail item", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws, piecesFixture, [{ id: "door-1", p1: [0, 0], p2: [1, 0], wallType: "door", material: "wood" }]);
      await user.click(railButton("Ficha"));
      act(() => screen.getByTestId("wall-door-1").click());
      expect(railButton("Ficha")).toHaveAttribute("aria-pressed", "false");

      await user.click(railButton("Ficha"));
      expect(railButton("Ficha")).toHaveAttribute("aria-pressed", "true");
      await user.click(railButton("Ficha"));
      expect(railButton("Ficha")).toHaveAttribute("aria-pressed", "false");

      await user.click(railButton("Ficha"));
      await user.click(railButton("Agir"));
      expect(railButton("Ficha")).toHaveAttribute("aria-pressed", "false");
      expect(zone()).toHaveAttribute("data-open", "false");
    });

    it("closes the sheet on a map tap without choosing an actor", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      act(() => screen.getByTestId("select-actor-c1").click());
      await user.click(railButton("Ficha"));
      expect(zone()).toHaveAttribute("data-open", "true");

      act(() => screen.getByTestId("select-actor-npc1").click());
      expect(zone()).toHaveAttribute("data-open", "false");
      expect(screen.getByTestId("map-stub")).toHaveAttribute("data-selected-piece-id", "");
      await user.click(railButton("Agir"));
      expect(screen.queryByLabelText("Compor ação")).not.toBeInTheDocument();
      // O mapa também não arma slot nem segurar com a ficha aberta.
      await user.click(railButton("Ficha"));
      expect(zone()).toHaveAttribute("data-open", "true");
      expect(screen.getByTestId("map-stub")).toHaveAttribute("data-has-long-press", "false");
      expect(screen.getByTestId("map-stub")).toHaveAttribute("data-has-empty-slot-click", "false");
    });

    it("closes the sheet when entering Arrumar", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      act(() => screen.getByTestId("select-actor-c1").click());
      await user.click(railButton("Ficha"));
      expect(zone()).toHaveAttribute("data-open", "true");
      await user.click(screen.getByRole("button", { name: "Arrumar" }));
      expect(zone()).toHaveAttribute("data-open", "false");

      // E a espera também cai.
      await user.click(screen.getByRole("button", { name: "Arrumar" }));
      await user.click(railButton("Ficha"));
      await user.click(screen.getByRole("button", { name: "Arrumar" }));
      expect(railButton("Ficha")).toHaveAttribute("aria-pressed", "false");
    });

    it("opens on the actor chosen in Agir por and on the card of Personagens", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      await user.click(railButton("Agir"));
      await user.click(await screen.findByRole("button", { name: "Capanga" }));
      await user.click(railButton("Ficha"));
      expect(requested).toContain("npc1");
      await user.click(railButton("Ficha"));

      await user.click(await screen.findByRole("button", { name: "Ver histórico" }));
      await user.click(asideTab("Personagens"));
      await user.click(await screen.findByTestId("character-row-c1"));
      expect(zone()).toHaveAttribute("data-open", "true");
      expect(requested).toContain("c1");
      expect(screen.getByTestId("match-aside")).toHaveAttribute("data-open", "false");
    });

    it("in the compact two columns the Histórico opens over the map with no width button, next to the always visible queue", async () => {
      mockScreen({ width: 907, height: 303 });
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      expect(screen.getByTestId("match-queue")).toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: /(Ver|Ocultar) histórico/ }));
      expect(screen.getByTestId("match-aside")).toHaveAttribute("data-aside-mode", "expanded");
      expect(screen.queryByRole("button", { name: /(Ampliar|Reduzir) o Histórico/ })).not.toBeInTheDocument();
      await user.click(screen.getByTestId("aside-expand-scrim"));
      expect(screen.getByTestId("match-aside")).toHaveAttribute("data-aside-mode", "closed");
    });

    it("on a narrow landscape screen the Histórico opens expanded and a tap outside closes it", async () => {
      mockScreen({ width: 907, height: 427 });
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      await user.click(screen.getByRole("button", { name: /(Ver|Ocultar) histórico/ }));
      expect(screen.getByTestId("match-aside")).toHaveAttribute("data-aside-mode", "expanded");
      await user.click(screen.getByTestId("aside-expand-scrim"));
      expect(screen.getByTestId("match-aside")).toHaveAttribute("data-aside-mode", "closed");
    });

    it("the add-to-match button uses the short label only in the docked 200 px Histórico", async () => {
      server.use(
        http.get(`${baseUrl}/campaigns/:id`, () =>
          HttpResponse.json({ campaign: campaignWithNpcsApi([npcFixture]) }),
        ),
      );
      mockScreen({ width: 844, height: 427 });
      renderWithProviders(
        <GameMasterPage token="fake-jwt-token" matchId="match-1" campaignId="campaign-1" />,
      );
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      await user.click(screen.getByRole("button", { name: /(Ver|Ocultar) histórico/ }));
      await user.click(asideTab("Personagens"));
      // Ampliado (280): o texto completo.
      expect(await screen.findByRole("button", { name: "Adicionar à partida" })).toHaveTextContent("Adicionar à partida");
      await user.click(screen.getByRole("button", { name: "Reduzir o Histórico" }));
      expect(screen.getByTestId("match-aside")).toHaveAttribute("data-aside-mode", "docked");
      expect(await screen.findByRole("button", { name: "Adicionar à partida" })).toHaveTextContent(/^Adicionar$/);
    });

    it("on a portrait phone, opening the Histórico drawer closes the sheet and vice versa", async () => {
      mockScreen({ width: 390, height: 800 });
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      const headerHistory = () => screen.getByRole("button", { name: /(Ver|Ocultar) histórico/ });
      act(() => screen.getByTestId("select-actor-c1").click());
      await user.click(railButton("Ficha"));
      expect(zone()).toHaveAttribute("data-open", "true");

      await user.click(headerHistory());
      expect(screen.getByTestId("match-aside")).toHaveAttribute("data-open", "true");
      expect(zone()).toHaveAttribute("data-open", "false");

      await user.click(railButton("Ficha"));
      expect(zone()).toHaveAttribute("data-open", "true");
      expect(screen.getByTestId("match-aside")).toHaveAttribute("data-open", "false");
    });

        it("keeps the sheet open on the same character across a layout change", async () => {
      const screenMock = mockScreen({ width: 390, height: 800 });
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      act(() => screen.getByTestId("select-actor-c1").click());
      await user.click(railButton("Ficha"));
      expect(await within(zone()).findByTestId("match-sheet")).toBeInTheDocument();
      expect(screen.queryByTestId("match-queue")).not.toBeInTheDocument();

      screenMock.resize({ width: 1400, height: 900 });
      expect(screen.getByTestId("match-queue")).toBeInTheDocument();
      expect(zone()).toHaveAttribute("data-open", "true");
      expect(within(zone()).getByTestId("match-sheet")).toBeInTheDocument();
      expect(railButton("Ficha")).toHaveAttribute("aria-pressed", "true");
    });
  });

  describe("the sheet in place of the column", () => {
    const zone = () => screen.getByTestId("match-sheet-zone");
    beforeEach(() => {
      server.use(
        http.get(`${baseUrl}/charactersheets/:id`, ({ params }) =>
          HttpResponse.json({ characterSheet: { uuid: params.id } }),
        ),
      );
    });

    it("closes the sheet when a section is chosen below 1280 px (the sheet takes the section's place)", async () => {
      mockScreen({ width: 1100, height: 800 });
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      act(() => screen.getByTestId("select-actor-c1").click());
      await user.click(railButton("Ficha"));
      expect(zone()).toHaveAttribute("data-open", "true");

      await user.click(railButton("Partida"));
      expect(zone()).toHaveAttribute("data-open", "false");
      expect(railButton("Partida")).toHaveAttribute("aria-pressed", "true");
    });

    it("closes the sheet when a section is chosen on a short landscape phone", async () => {
      mockScreen({ width: 844, height: 330 });
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      act(() => screen.getByTestId("select-actor-c1").click());
      await user.click(railButton("Ficha"));
      expect(zone()).toHaveAttribute("data-open", "true");

      await user.click(railButton("Partida"));
      expect(zone()).toHaveAttribute("data-open", "false");
    });

    it("keeps the sheet box open when a section is chosen from 1280 px", async () => {
      mockScreen({ width: 1400, height: 900 });
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      act(() => screen.getByTestId("select-actor-c1").click());
      await user.click(railButton("Ficha"));
      await user.click(railButton("Partida"));
      expect(zone()).toHaveAttribute("data-open", "true");
    });
  });

  describe("other screen sizes", () => {
    it("renders the queue in its own zone with Agir first once the queue splits", async () => {
      mockScreen({ width: 1400, height: 900 });
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      const queue = screen.getByTestId("match-queue");
      // O jsdom não avalia @media: a zona da fila (escondida por padrão) fica fora da árvore de acessibilidade.
      expect(within(queue).getByRole("button", { name: "Abrir próxima", hidden: true })).toBeInTheDocument();
      const panel = screen.getByTestId("match-panel");
      expect(within(panel).queryByRole("button", { name: "Abrir próxima" })).not.toBeInTheDocument();
      expect(within(panel).getByText("Agir por")).toBeInTheDocument();
      const items = Array.from(railButton("Agir").parentElement!.querySelectorAll("button"));
      expect(items.map((b) => b.textContent)).toEqual(["⚔Agir", "📜Ficha", "🎲Partida"]);
      expect(railButton("Agir")).toHaveAttribute("aria-pressed", "true");
      await user.click(railButton("Partida"));
      expect(within(screen.getByTestId("match-panel")).getByRole("button", { name: "Nova cena" })).toBeInTheDocument();
      expect(screen.getByTestId("match-queue")).toBeInTheDocument();
    });

    it("stacks a portrait tablet like the phone: four nav items and no split queue", async () => {
      mockScreen({ width: 753, height: 1205 });
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      expect(screen.queryByTestId("match-queue")).not.toBeInTheDocument();
      expect(railButton(/^Fila/).parentElement!.querySelectorAll("button")).toHaveLength(4);
    });

    it("keeps the Histórico column and the sheet open together on a portrait tablet", async () => {
      server.use(
        http.get(`${baseUrl}/charactersheets/:id`, ({ params }) =>
          HttpResponse.json({ characterSheet: { uuid: params.id } }),
        ),
      );
      mockScreen({ width: 753, height: 1205 });
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      const headerHistory = () => screen.getByRole("button", { name: /(Ver|Ocultar) histórico/ });
      const zone = () => screen.getByTestId("match-sheet-zone");
      act(() => screen.getByTestId("select-actor-c1").click());
      await user.click(railButton("Ficha"));
      await user.click(headerHistory());
      expect(screen.getByTestId("match-aside")).toHaveAttribute("data-open", "true");
      expect(zone()).toHaveAttribute("data-open", "true");

      // Escolher outra seção fecha a folha, como no celular; o Histórico fica.
      await user.click(railButton("Agir"));
      expect(zone()).toHaveAttribute("data-open", "false");
      expect(screen.getByTestId("match-aside")).toHaveAttribute("data-open", "true");
    });

    it("falls back to one section at a time on a short landscape phone", async () => {
      mockScreen({ width: 844, height: 330 });
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      expect(screen.queryByTestId("match-queue")).not.toBeInTheDocument();
      expect(railButton(/^Fila/).parentElement!.querySelectorAll("button")).toHaveLength(4);
      expect(screen.getByRole("button", { name: "Abrir próxima" })).toBeInTheDocument();
    });

    it("hides the reaction hint while the split queue is on screen", async () => {
      mockScreen({ width: 1400, height: 900 });
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      act(() => ws.emit("action_queued", { actionId: "a1", actorId: "c1", bars: ["action"] }));
      act(() =>
        ws.emit("turn_opened", {
          turnId: "t1", actorId: "c1", actionId: "a1", actionType: "",
          action: { uuid: "a1", actorId: "c1", reactionKind: "", targetId: ["npc1"], attack: {} },
        }),
      );
      expect(screen.getByRole("group", { name: "Reagir — Capanga", hidden: true })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Um NPC seu é alvo — reaja no painel." })).not.toBeInTheDocument();
    });
  });

  it("abre a próxima ação e antecipa uma da fila", async () => {
    renderMasterPage();
    const ws = await waitForSocket();
    openWithServerBoard(ws);
    act(() => ws.emit("action_queued", { actionId: "a1", actorId: "c1", bars: ["action"] }));
    // O badge do rail conta o que está na fila.
    expect(screen.getByRole("button", { name: /Fila/ })).toHaveTextContent("1");
    // A mesa abre com o painel fechado em tela estreita: abre a Fila pela aba do rail.
    await user.click(screen.getByRole("button", { name: /Fila/ }));
    act(() => screen.getByRole("button", { name: "Abrir agora" }).click());

    let sent = ws.send.mock.calls.map((c) => JSON.parse(c[0] as string));
    expect(sent[sent.length - 1]).toMatchObject({ type: "pull_action", payload: { actionId: "a1" } });

    act(() => screen.getByRole("button", { name: "Abrir próxima" }).click());
    sent = ws.send.mock.calls.map((c) => JSON.parse(c[0] as string));
    expect(sent[sent.length - 1]?.type).toBe("open_next_action");
  });

  // T13/F6(2): o fantasma do MESTRE para uma ação na fila com `move` — o destino vem de
  // `action.move.position` (contrato), a origem é a posição atual da peça no tabuleiro.
  // Some no turn_opened porque a fila já tira a ação de `state.queue` ali (combatReducer).
  it("T13: action_queued com move desenha o fantasma do mestre no mapa, que some ao abrir o turno", async () => {
    renderMasterPage();
    const ws = await waitForSocket();
    openWithServerBoard(ws);

    act(() =>
      ws.emit("action_queued", {
        actionId: "a1",
        actorId: "npc1",
        bars: ["move"],
        action: {
          uuid: "a1",
          actorId: "npc1",
          reactionKind: "",
          move: { category: "Dash", from: [4, 4, 0], position: [6, 4, 0], finalSpeed: 12 },
        },
      }),
    );

    let mapStub = screen.getByTestId("map-stub");
    expect(JSON.parse(mapStub.getAttribute("data-ghosts") ?? "[]")).toEqual([
      { from: [4, 4, 0], to: [6, 4, 0] },
    ]);

    act(() => ws.emit("turn_opened", { turnId: "t1", actorId: "npc1", actionId: "a1", actionType: "" }));
    mapStub = screen.getByTestId("map-stub");
    expect(JSON.parse(mapStub.getAttribute("data-ghosts") ?? "[]")).toEqual([]);
  });

  // Fix round 1 (Important 2): uma ação que o PRÓPRIO mestre declarou por um NPC chega a
  // `state.declared` (pelo ack `action_enqueued`) E a `state.queue` (`action_queued` é
  // master-only, sempre, mesmo para quem declarou) com o MESMO actionId — sem a exclusão em
  // `useGameTable`, o fantasma apareceria duplicado sobre a mesma peça.
  it("T13: o fantasma de uma ação que o próprio mestre declarou por um NPC não duplica", async () => {
    renderMasterPage();
    const ws = await waitForSocket();
    openWithServerBoard(ws);

    const npcButton = await screen.findByTestId("select-actor-npc1");
    act(() => npcButton.click());
    act(() => screen.getByTestId("empty-slot").click());
    const declareButton = await screen.findByRole("button", { name: /declarar/i });
    act(() => declareButton.click());

    // O ack estampa o actionId real em `state.declared`.
    act(() => ws.emit("action_enqueued", { actionId: "a1" }));
    // `action_queued` chega para o mestre com o MESMO actionId, como sempre (master-only).
    act(() =>
      ws.emit("action_queued", {
        actionId: "a1",
        actorId: "npc1",
        bars: ["move"],
        action: {
          uuid: "a1",
          actorId: "npc1",
          reactionKind: "",
          move: { category: "Dash", from: [4, 4, 0], position: [9, 9, 0], finalSpeed: 10 },
        },
      }),
    );

    const mapStub = screen.getByTestId("map-stub");
    const ghosts = JSON.parse(mapStub.getAttribute("data-ghosts") ?? "[]");
    expect(ghosts).toHaveLength(1);
    expect(ghosts[0]).toEqual({ from: [4, 4, 0], to: [9, 9, 0] });
  });

  // F10/B12: o mestre não recebe `ownQueue` — as declaradas dele (pelos NPCs) se reconciliam
  // pela `queue`. Depois de um reinício a Fila vem vazia, e a lista e o fantasma vão junto.
  describe("F10: as declaradas do mestre seguem a fila do servidor", () => {
    const declareNpcMove = async (ws: { emit: (t: string, p: unknown) => void }) => {
      act(() => screen.getByTestId("select-actor-npc1").click());
      act(() => screen.getByTestId("empty-slot").click());
      act(() => screen.getByRole("button", { name: /declarar/i }).click());
      act(() => ws.emit("action_enqueued", { actionId: "a1" }));
      await vi.waitFor(() => expect(screen.getAllByTestId("declared-row")).toHaveLength(1));
    };
    const ghosts = () => JSON.parse(screen.getByTestId("map-stub").getAttribute("data-ghosts") ?? "[]");
    const fullState = (ws: { emit: (t: string, p: unknown) => void }, extra: Record<string, unknown> = {}) =>
      act(() => ws.emit("match_full_state", {
        roundMode: "Race", bars: { seq: 1, prices: {}, characters: [], order: [] }, ...extra,
      }));

    it("a que a queue não tem sai da lista e o fantasma some", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      await screen.findByTestId("select-actor-npc1");
      await declareNpcMove(ws);
      expect(ghosts()).toHaveLength(1);

      fullState(ws); // `queue` ausente = fila vazia (contrato)

      await vi.waitFor(() => expect(screen.queryAllByTestId("declared-row")).toHaveLength(0));
      expect(ghosts()).toEqual([]);
    });

    it("a que a queue tem fica", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      await screen.findByTestId("select-actor-npc1");
      await declareNpcMove(ws);

      fullState(ws, {
        queue: [{
          actionId: "a1", actorId: "npc1", bars: ["move"],
          action: { uuid: "a1", actorId: "npc1", reactionKind: "", move: { category: "Dash", position: [9, 9, 0], finalSpeed: 10 } },
        }],
      });
      await act(async () => {});
      expect(screen.getAllByTestId("declared-row")).toHaveLength(1);
      expect(ghosts()).toHaveLength(1);
    });
  });

  it("F7: turno aberto mostra o card em andamento na Fila, com o cálculo anexado", async () => {
    renderMasterPage();
    const ws = await waitForSocket();
    openWithServerBoard(ws);
    act(() => ws.emit("action_queued", { actionId: "a1", actorId: "c1", bars: ["action"] }));
    act(() => ws.emit("turn_opened", { turnId: "t1", actorId: "c1", actionId: "a1", actionType: "" }));
    act(() =>
      ws.emit("resolution_updated", {
        turnId: "t1",
        isSettled: false,
        targets: [
          {
            targetId: "npc1",
            avoided: false,
            defended: false,
            dodgeTotal: 10,
            defenseTotal: 5,
            rawDamage: 8,
            defenseApplied: 0,
            projectedDamage: 8,
          },
        ],
      }),
    );

    const openRow = screen.getByTestId("queue-open");
    expect(within(openRow).getByText(/em andamento/i)).toBeInTheDocument();
    expect(within(openRow).getByText("Capanga")).toBeInTheDocument();
  });

  // BF3: a ordem real no socket do mestre em open_next_action é resolution_updated(settled=
  // false) ANTES de turn_opened — o teste acima cobre a ordem antiga (turn_opened primeiro),
  // este cobre a real: sem o fix o card em andamento não mostra o cálculo.
  it("BF3: resolução chega antes do turn_opened (ordem real) e mesmo assim aparece no card em andamento", async () => {
    renderMasterPage();
    const ws = await waitForSocket();
    openWithServerBoard(ws);
    act(() => ws.emit("action_queued", { actionId: "a1", actorId: "c1", bars: ["action"] }));
    act(() =>
      ws.emit("resolution_updated", {
        turnId: "t1",
        isSettled: false,
        targets: [
          {
            targetId: "npc1",
            avoided: false,
            defended: false,
            dodgeTotal: 10,
            defenseTotal: 5,
            rawDamage: 8,
            defenseApplied: 0,
            projectedDamage: 8,
          },
        ],
      }),
    );
    act(() => ws.emit("turn_opened", { turnId: "t1", actorId: "c1", actionId: "a1", actionType: "" }));

    const openRow = screen.getByTestId("queue-open");
    expect(within(openRow).getByText(/em andamento/i)).toBeInTheDocument();
    expect(within(openRow).getByText("Capanga")).toBeInTheDocument();
  });

  // I1: depois de uma reconexão a linha da fila não volta (`openQueued` nulo) — a declaração
  // do card em andamento vem só de `openTurn.action`, sem as barras.
  it("I1: match_full_state com openTurn.action mostra a declaração no card em andamento", async () => {
    renderMasterPage();
    const ws = await waitForSocket();
    openWithServerBoard(ws);
    act(() =>
      ws.emit("match_full_state", {
        roundMode: "Free",
        bars: { seq: 1, prices: {}, characters: [], order: [] },
        openTurn: {
          turnId: "t1",
          actorId: "c1",
          actionId: "a1",
          action: {
            uuid: "a1",
            actorId: "c1",
            targetId: ["npc1"],
            attack: { weapon: "Sword", hit: { skillName: "Accuracy", skillValue: 0, result: 14 } },
          },
        },
      }),
    );

    const openRow = screen.getByTestId("queue-open");
    expect(within(openRow).getByText(/em andamento/i)).toBeInTheDocument();
    expect(within(openRow).getByText(/Arma: Sword/)).toBeInTheDocument();
    expect(within(openRow).getByText(/Alvos: Capanga/)).toBeInTheDocument();
    expect(within(openRow).queryByText(/Custo:/)).not.toBeInTheDocument();
  });

  it("mostra o diálogo que o servidor computou e reenvia com confirm", async () => {
    renderMasterPage();
    const ws = await waitForSocket();
    openWithServerBoard(ws);
    act(() =>
      ws.emit("close_turn_refused", {
        turnId: "t1",
        pendingReactions: [{ reactionId: "r1", actorId: "c2", kind: "repel" }],
      }),
    );
    act(() => screen.getByRole("button", { name: /fechar mesmo assim/i }).click());

    const sent = ws.send.mock.calls.map((c) => JSON.parse(c[0] as string));
    expect(sent[sent.length - 1]).toEqual({ type: "close_turn", payload: { confirm: true } });
  });

  it("compõe ação por um NPC com enqueue_action, não com enqueue_master_action", async () => {
    renderMasterPage();
    const ws = await waitForSocket();
    openWithServerBoard(ws);

    const actorButton = await screen.findByTestId("select-actor-npc1");
    // 1º clique sem ator selecionado: vira ator (não alvo). 2º clique, já com o NPC
    // como ator: qualquer clique marca alvo — na própria peça, alvejar a si mesmo é
    // legítimo (§6) — e é o que deixa "Declarar" habilitado (tem alvo).
    act(() => actorButton.click());
    act(() => actorButton.click());
    const declareButton = await screen.findByRole("button", { name: /declarar/i });
    expect(declareButton).not.toBeDisabled();
    act(() => declareButton.click());

    const sent = ws.send.mock.calls.map((c) => JSON.parse(c[0] as string));
    expect(sent[sent.length - 1]?.type).toBe("enqueue_action");
    expect(sent[sent.length - 1]?.payload.actorId).toBe("npc1");
  });

  describe("D3: the master's sheet follows the last touched piece and leaves the map quiet", () => {
    const mapStub = () => screen.getByTestId("map-stub");
    const zone = () => screen.getByTestId("match-sheet-zone");
    const openFicha = async () => {
      await user.click(railButton("Ficha"));
    };

    it("without an actor: the sheet waits for a piece; tapping an NPC shows its sheet without choosing it or going to Agir", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      await openFicha();
      // A espera troca a dica do mapa pela da ficha.
      expect(screen.getByText("Toque numa peça para ver a ficha.")).toBeInTheDocument();
      expect(screen.queryByText("Toque num NPC para agir por ele.")).not.toBeInTheDocument();

      act(() => screen.getByTestId("select-actor-npc1").click());
      expect(await within(zone()).findByTestId("match-sheet")).toBeInTheDocument();
      expect(mapStub()).toHaveAttribute("data-selected-piece-id", "");
      expect(railButton("Agir")).toHaveAttribute("aria-pressed", "false");
      expect(railButton("Ficha")).toHaveAttribute("aria-pressed", "true");
    });

    it("with an actor chosen: the sheet opens on it and a map tap only closes it, without targeting", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      act(() => screen.getByTestId("select-actor-npc1").click());
      await openFicha();
      expect(await within(zone()).findByTestId("match-sheet")).toBeInTheDocument();

      act(() => screen.getByTestId("select-actor-c1").click());
      expect(zone()).toHaveAttribute("data-open", "false");
      expect(mapStub()).toHaveAttribute("data-selected-piece-id", "piece-npc1");

      await user.click(railButton("Agir"));
      expect(screen.getByRole("button", { name: /declarar/i })).toBeDisabled();
    });

    it("with the sheet open, the scrim takes the map's touches and a stray hold or empty-slot tap targets nothing", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      act(() => screen.getByTestId("select-actor-npc1").click());
      const preview = mapStub().getAttribute("data-intent-preview");
      await openFicha();

      // O véu cobre o mapa: o toque lento nunca chega à peça (nem arma o anel de segurar). Os handlers
      // ficam no mapa (tirá-los re-renderizava o mapa ao abrir e fechar a ficha) e filtram a ficha
      // aberta: tocar numa casa vazia não faz nada; segurar uma peça só fecha a ficha, como o toque.
      expect(screen.getByTestId("sheet-scrim")).toBeInTheDocument();
      act(() => screen.getByTestId("empty-slot").click());
      expect(zone()).toHaveAttribute("data-open", "true");
      expect(mapStub()).toHaveAttribute("data-intent-preview", preview ?? "");
      fireEvent.contextMenu(screen.getByTestId("select-actor-c1"));
      expect(zone()).toHaveAttribute("data-open", "false");
      expect(mapStub()).toHaveAttribute("data-intent-preview", preview ?? "");
    });
  });

  describe("parede", () => {
    const wallFixture = (over: Record<string, unknown> = {}) => ({
      id: "door-1", p1: [0, 0], p2: [1, 0], wallType: "door", material: "wood",
      move: true, sense: "full", direction: "both", open: false, locked: true,
      hp: 10, maxHp: 10, resistance: 0, destroyed: false, ...over,
    });

    it("sem NPC: tocar numa porta abre o card da Ação do Mestre, com a vida, que abre na hora (trancada ou não)", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws, piecesFixture, [wallFixture({ hp: 7 })]);

      act(() => screen.getByTestId("wall-door-1").click());
      const card = await screen.findByRole("region", { name: "Ação do Mestre" });
      expect(card).toHaveTextContent("Porta");
      expect(card).toHaveTextContent("Vida 7/10");
      expect(card).toHaveTextContent("Fechada, trancada.");
      act(() => within(card).getByRole("button", { name: "Abrir" }).click());

      expect(ws.sent("enqueue_master_action")).toEqual([{ targetIds: ["door-1"], interact: { kind: "open" } }]);
      expect(ws.sent("enqueue_action")).toEqual([]);

      act(() => within(card).getByRole("button", { name: "Soltar as paredes" }).click());
      expect(screen.queryByRole("region", { name: "Ação do Mestre" })).not.toBeInTheDocument();
    });

    it("sem NPC: toda parede é tocável — a comum ganha Destruir; a destruída mostra que caiu", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws, piecesFixture, [
        wallFixture({ wallType: "wall", maxHp: 0, hp: 0 }),
        wallFixture({ id: "wall-2", wallType: "wall", destroyed: true, hp: 0 }),
      ]);
      expect(screen.getByTestId("wall-door-1")).toHaveAttribute("data-tappable", "true");
      expect(screen.getByTestId("wall-wall-2")).toHaveAttribute("data-tappable", "true");

      act(() => screen.getByTestId("wall-door-1").click());
      const card = await screen.findByRole("region", { name: "Ação do Mestre" });
      expect(card).toHaveTextContent("Indestrutível");
      act(() => within(card).getByRole("button", { name: "Destruir" }).click());
      // Sem volta: um clique errado não derruba — pede confirmação, e Cancelar não manda nada.
      expect(ws.sent("enqueue_master_action")).toEqual([]);
      let confirm = screen.getByRole("dialog", { name: "Destruir" });
      act(() => within(confirm).getByRole("button", { name: "Cancelar" }).click());
      expect(screen.queryByRole("dialog", { name: "Destruir" })).not.toBeInTheDocument();
      expect(ws.sent("enqueue_master_action")).toEqual([]);
      act(() => within(card).getByRole("button", { name: "Destruir" }).click());
      confirm = screen.getByRole("dialog", { name: "Destruir" });
      act(() => within(confirm).getByRole("button", { name: "Destruir" }).click());
      expect(ws.sent("enqueue_master_action")).toEqual([{ targetIds: ["door-1"], interact: { kind: "destroy" } }]);

      act(() => screen.getByTestId("wall-wall-2").click());
      expect(screen.getByRole("region", { name: "Ação do Mestre" })).toHaveTextContent("Destruída · vida 0/10");
      expect(within(screen.getByRole("region", { name: "Ação do Mestre" })).queryByRole("button", { name: "Destruir" })).not.toBeInTheDocument();
    });

    it("sem NPC: segurar junta paredes, e Destruir derruba todas as de pé (o terremoto)", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws, piecesFixture, [
        wallFixture({ wallType: "wall" }),
        wallFixture({ id: "wall-2", wallType: "window" }),
        wallFixture({ id: "wall-3", wallType: "wall", destroyed: true, hp: 0 }),
      ]);
      act(() => screen.getByTestId("wall-door-1").click());
      fireEvent.contextMenu(screen.getByTestId("wall-wall-2"));
      fireEvent.contextMenu(screen.getByTestId("wall-wall-3"));
      const card = screen.getByRole("region", { name: "Ação do Mestre" });
      expect(card).toHaveTextContent("3 paredes");
      act(() => within(card).getByRole("button", { name: "Destruir 2" }).click());
      const confirm = screen.getByRole("dialog", { name: "Destruir" });
      expect(confirm).toHaveTextContent("Destruir 2 paredes?");
      act(() => within(confirm).getByRole("button", { name: "Destruir" }).click());
      expect(ws.sent("enqueue_master_action")).toEqual([{ targetIds: ["door-1", "wall-2"], interact: { kind: "destroy" } }]);
    });

    it("com NPC: a parede vai só ao compositor — a mão do mestre não aparece", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws, piecesFixture, [wallFixture({ locked: false })]);

      act(() => screen.getByTestId("select-actor-npc1").click());
      act(() => screen.getByTestId("wall-door-1").click());
      expect(screen.getByRole("radiogroup", { name: "O que fazer" })).toBeInTheDocument();
      expect(screen.queryByRole("region", { name: "Ação do Mestre" })).not.toBeInTheDocument();
    });

    it("com NPC: a parede é alvo do compositor e Declarar manda enqueue_action pelo NPC", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws, piecesFixture, [wallFixture({ locked: false })]);

      act(() => screen.getByTestId("select-actor-npc1").click());
      act(() => screen.getByTestId("wall-door-1").click());
      act(() => screen.getByRole("button", { name: /^declarar/i }).click());

      const sent = ws.sent("enqueue_action") as Array<Record<string, unknown>>;
      expect(sent).toHaveLength(1);
      expect(sent[0]).toMatchObject({ actorId: "npc1", targetId: ["door-1"], interact: { kind: "open" } });
      expect(ws.sent("enqueue_master_action")).toEqual([]);
    });

    it("sem NPC: uma porta secreta ainda escondida mostra Revelar", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws, piecesFixture, [wallFixture({ wallType: "secret_door", locked: false })]);

      act(() => screen.getByTestId("wall-door-1").click());
      const card = await screen.findByRole("region", { name: "Ação do Mestre" });
      act(() => within(card).getByRole("button", { name: "Revelar" }).click());
      expect(ws.sent("enqueue_master_action")).toEqual([{ targetIds: ["door-1"], interact: { kind: "reveal" } }]);
    });
  });

  it("escolhe o NPC pelo painel Agir e tocar de novo o solta", async () => {
    renderMasterPage();
    const ws = await waitForSocket();
    openWithServerBoard(ws);

    act(() => screen.getByRole("button", { name: "Agir" }).click());
    const chip = await screen.findByRole("button", { name: "Capanga" });
    act(() => chip.click());
    expect(screen.getByRole("button", { name: "Capanga" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByLabelText("Compor ação")).toBeInTheDocument();

    act(() => screen.getByRole("button", { name: "Capanga" }).click());
    expect(screen.getByRole("button", { name: "Capanga" })).toHaveAttribute("aria-pressed", "false");
  });

  describe("the action panel circle", () => {
    const door = {
      id: "door-1", p1: [0, 0], p2: [1, 0], wallType: "door", material: "wood",
      move: true, sense: "full", direction: "both", open: false, locked: false,
      hp: 7, maxHp: 10, resistance: 0, destroyed: false,
    };

    it("shows the acting NPC in the circle with the agindo tag and its bars", async () => {
      renderMasterPage();
      openWithServerBoard(await waitForSocket());

      act(() => screen.getByTestId("select-actor-npc1").click());
      expect(await screen.findByText("Capanga", { selector: "[title]" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "agindo", pressed: true })).toBeInTheDocument();
      expect(screen.getByRole("group", { name: "Vida" })).toHaveTextContent("10/10");
      expect(screen.getByTestId("balance-action")).toBeInTheDocument();
    });

    it("comes first in the panel, above Agir por, and stays out of what scrolls", async () => {
      renderMasterPage();
      openWithServerBoard(await waitForSocket());
      act(() => screen.getByTestId("select-actor-npc1").click());
      const nick = await screen.findByText("Capanga", { selector: "[title]" });
      const pills = screen.getByText("Agir por");
      const composer = screen.getByLabelText("Compor ação");
      expect(nick.compareDocumentPosition(pills)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
      expect(pills.compareDocumentPosition(composer)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
      const scroll = screen.getByTestId("action-panel-scroll");
      expect(scroll).toContainElement(pills);
      expect(scroll).toContainElement(composer);
      expect(scroll).not.toContainElement(nick);
    });

    it("overhangs the map only in Agir, with someone in the circle", async () => {
      vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
        () => ({ height: 300, width: 390, left: 0, top: 0, right: 390, bottom: 300, x: 0, y: 0 }) as DOMRect,
      );
      try {
        mockScreen({ width: 390, height: 844 });
        renderMasterPage();
        openWithServerBoard(await waitForSocket());
        const inset = () => screen.getByTestId("map-stub").getAttribute("data-fit-inset-bottom");
        await screen.findByTestId("map-stub");
        await user.click(railButton("Agir"));
        expect(inset()).toBe("0");
        act(() => screen.getByTestId("select-actor-npc1").click());
        expect(inset()).toBe(String(headOverhang(390)));
        await user.click(railButton("Partida"));
        expect(inset()).toBe("0");
        await user.click(railButton("Agir"));
        expect(inset()).toBe(String(headOverhang(390)));
        await user.click(screen.getByRole("button", { name: "Arrumar" }));
        expect(inset()).toBe("0");
      } finally {
        vi.restoreAllMocks();
      }
    });

    it("the target takes the circle, and the bars are the target's", async () => {
      renderMasterPage();
      openWithServerBoard(await waitForSocket());

      act(() => screen.getByTestId("select-actor-npc1").click());
      act(() => screen.getByTestId("select-actor-c1").click());
      expect(await screen.findByText("alvo")).toBeInTheDocument();
      expect(screen.getByText("Gon", { selector: "[title]" })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "agindo" })).toBeNull();
      expect(screen.getByRole("group", { name: "Vida" })).toHaveTextContent("18");
    });

    it("turning agindo off keeps showing the NPC and the next piece tapped becomes the actor", async () => {
      renderMasterPage();
      openWithServerBoard(await waitForSocket());

      act(() => screen.getByTestId("select-actor-npc1").click());
      act(() => screen.getByRole("button", { name: "agindo", pressed: true }).click());
      expect(screen.queryByLabelText("Compor ação")).toBeNull();
      expect(screen.getByText("Capanga", { selector: "[title]" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "agindo", pressed: false })).toBeInTheDocument();

      act(() => screen.getByTestId("select-actor-npc1").click());
      expect(await screen.findByLabelText("Compor ação")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "agindo", pressed: true })).toBeInTheDocument();
    });

    it("tapping a player character shows it without a tag and opens Agir", async () => {
      renderMasterPage();
      openWithServerBoard(await waitForSocket());

      act(() => screen.getByTestId("select-actor-c1").click());
      expect(await screen.findByText("Gon", { selector: "[title]" })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "agindo" })).toBeNull();
      expect(screen.queryByText("alvo")).toBeNull();
      expect(screen.queryByLabelText("Compor ação")).toBeNull();
      expect(screen.getByRole("button", { name: "Capanga" })).toBeInTheDocument();
    });

    it("two targets: tapping the small one switches the circle and not the payload order", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws, piecesFixture, [door]);

      act(() => screen.getByTestId("select-actor-npc1").click());
      act(() => screen.getByTestId("select-actor-c1").click());
      fireEvent.contextMenu(screen.getByTestId("wall-door-1"));
      // O último marcado leva o círculo; o primeiro vai para a fila.
      const toGon = await screen.findByRole("button", { name: "Ver Gon" });
      act(() => toGon.click());
      expect(screen.getByText("Gon", { selector: "[title]" })).toBeInTheDocument();
      expect(screen.getAllByRole("button", { name: /^Ver (?!histórico)/ })).toHaveLength(1);
      expect(screen.queryByRole("button", { name: "Ver Gon" })).toBeNull();

      act(() => screen.getByRole("button", { name: /^declarar/i }).click());
      const sent = ws.sent("enqueue_action") as Array<{ targetId: string[] }>;
      expect(sent[0].targetId).toEqual(["c1", "door-1"]);
    });
  });

  it("passa draggablePieceIds vazio ao mapa — o servidor decide onde a peça para (I1)", async () => {
    renderMasterPage();
    openWithServerBoard(await waitForSocket());
    expect(await screen.findByTestId("map-stub")).toHaveAttribute(
      "data-draggable-piece-ids",
      "[]",
    );
  });

  // F2 removeu o `everyone` com participantes sintéticos `map-npc:*` (o antigo teste "F6"
  // cobria exatamente isso): um NPC do mapa que ainda não é participante não aparece mais
  // em Personagens — a rede de segurança do F2 rebusca os participantes até ele chegar.
  it("Personagens do mestre não inclui um NPC do mapa que ainda não é participante (F2)", async () => {
    server.use(
      http.get(`${baseUrl}/campaigns/:id`, () =>
        HttpResponse.json({
          campaign: campaignWithNpcsApi([{ ...npcFixture, uuid: "map-npc-1", nickName: "NPC Só no Mapa" }]),
        }),
      ),
    );

    renderWithProviders(
      <GameMasterPage token="fake-jwt-token" matchId="match-1" campaignId="campaign-1" />,
    );
    const ws = await waitForSocket();
    openWithServerBoard(ws, [
      ...piecesFixture,
      {
        id: "piece-mapnpc",
        characterId: "map-npc-1",
        coord: { slot: { kind: "square", col: 6, row: 6 }, z: 0 },
        visible: true,
      },
    ]);

    const toggle = await screen.findByRole("button", { name: "Ver histórico" });
    act(() => toggle.click());
    act(() => asideTab("Personagens").click());

    // Continua mostrando os participantes normais.
    expect(await screen.findByText("Gon")).toBeInTheDocument();
    // Só como candidato do "Adicionar à partida" (lista fechada) — nunca como card de personagem.
    expect(screen.queryByText("NPC Só no Mapa", { ignore: "[aria-hidden=true] *" })).not.toBeInTheDocument();
  });

  it("F11: inspecionar uma peça que o mestre não controla não troca a aba da direita", async () => {
    // mesmo arranjo do teste de inspeção existente (mestre, sem ator, clica na peça de um
    // jogador) — invertido: a aba da direita continua em Histórico, não pula para Personagens.
    renderMasterPage();
    const ws = await waitForSocket();
    openWithServerBoard(ws);

    const pcButton = await screen.findByTestId("select-actor-c1");
    const sentBefore = ws.send.mock.calls.length;
    act(() => pcButton.click());

    // Nada de novo é enviado pelo clique além de observar a peça (o tabuleiro pelos olhos dela).
    const sentAfter = ws.send.mock.calls.slice(sentBefore).map((c) => (JSON.parse(c[0] as string) as { type: string }).type);
    expect(sentAfter).toEqual(["watch_piece_view"]);
    // A gaveta começa fechada nesta viewport de teste (sem setAsideOpen no tap agora) — abrir
    // pra inspecionar em qual aba ela ficou.
    act(() => screen.getByRole("button", { name: "Ver histórico" }).click());
    expect(screen.getByRole("button", { name: "Histórico" })).toHaveAttribute("aria-pressed", "true");
    expect(asideTab("Personagens")).toHaveAttribute("aria-pressed", "false");
    // não virou ator: a bottom sheet de compor ação não aparece
    expect(screen.queryByRole("button", { name: /declarar/i })).not.toBeInTheDocument();

    // F7 (M1): o anel é de INSPEÇÃO, não de seleção de ator — os dois props do viewer
    // não podem apontar para a mesma peça aqui.
    const mapStub = screen.getByTestId("map-stub");
    expect(mapStub).toHaveAttribute("data-inspected-piece-id", "piece-c1");
    expect(mapStub).toHaveAttribute("data-selected-piece-id", "");
  });

  // F7 (M1): sem ator selecionado não há alvo pra um hold marcar, nem actorSlot pra um
  // clique em slot vazio desenhar — os dois handlers ficam de fora do viewer até um NPC
  // virar ator; depois de virar, o anel de seleção (não mais inspeção) segue a peça dele.
  it("sem ator: onPieceLongPress/onEmptySlotClick não vão pro viewer; com ator, o anel de seleção segue a peça (F7)", async () => {
    renderMasterPage();
    const ws = await waitForSocket();
    openWithServerBoard(ws);

    let mapStub = await screen.findByTestId("map-stub");
    expect(mapStub).toHaveAttribute("data-has-long-press", "false");
    expect(mapStub).toHaveAttribute("data-has-empty-slot-click", "false");

    const npcButton = await screen.findByTestId("select-actor-npc1");
    act(() => npcButton.click());

    mapStub = screen.getByTestId("map-stub");
    expect(mapStub).toHaveAttribute("data-has-long-press", "true");
    expect(mapStub).toHaveAttribute("data-has-empty-slot-click", "true");
    expect(mapStub).toHaveAttribute("data-selected-piece-id", "piece-npc1");
    expect(mapStub).toHaveAttribute("data-inspected-piece-id", "");
  });

  // F7 (M1): a dica muda quando a partida não tem NENHUM NPC controlável — "clique num
  // NPC" seria um beco sem saída, já que não existe nenhum pra clicar.
  it("sem NPC nenhum na partida, o painel Agir diz isso em vez de mandar escolher um NPC (F7)", async () => {
    server.use(
      http.get(`${baseUrl}/matches/:id/participants`, () =>
        HttpResponse.json({
          participants: [participantsFixture[0]], // só o PC (Gon) — nenhum NPC
        }),
      ),
    );
    renderMasterPage();
    const ws = await waitForSocket();
    openWithServerBoard(ws);

    act(() => screen.getByRole("button", { name: "Agir" }).click());
    expect(
      await screen.findByText(/nenhum npc nesta partida/i),
    ).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Agir por" })).not.toBeInTheDocument();
  });

  // F7 (M1): um NPC do mapa que NÃO é participante da partida é inspecionado (nunca vira
  // ator) — a mensagem "não está inscrito" saiu com F2 (a rede de segurança do B11 cobre
  // a janela e o participante chega pouco depois).
  it("NPC do mapa fora da partida: inspeciona sem virar ator (F7)", async () => {
    server.use(
      http.get(`${baseUrl}/campaigns/:id`, () =>
        HttpResponse.json({
          campaign: campaignWithNpcsApi([{ ...npcFixture, uuid: "map-npc-1", nickName: "NPC Só no Mapa" }]),
        }),
      ),
    );
    renderWithProviders(
      <GameMasterPage token="fake-jwt-token" matchId="match-1" campaignId="campaign-1" />,
    );
    const ws = await waitForSocket();
    openWithServerBoard(ws, [
      ...piecesFixture,
      {
        id: "piece-mapnpc",
        characterId: "map-npc-1",
        coord: { slot: { kind: "square", col: 6, row: 6 }, z: 0 },
        visible: true,
      },
    ]);

    const mapNpcButton = await screen.findByTestId("select-actor-map-npc-1");
    act(() => mapNpcButton.click());

    const mapStub = screen.getByTestId("map-stub");
    expect(mapStub).toHaveAttribute("data-inspected-piece-id", "piece-mapnpc");
    expect(mapStub).toHaveAttribute("data-selected-piece-id", "");
    // não virou ator
    expect(screen.queryByRole("button", { name: /declarar/i })).not.toBeInTheDocument();
  });

  // Abre "Adicionar à partida" na aba Personagens e arrasta o card do NPC; devolve o card.
  const openCandidates = async () => {
    act(() => screen.getByRole("button", { name: "Ver histórico" }).click());
    act(() => asideTab("Personagens").click());
    await user.click(await screen.findByRole("button", { name: "Adicionar à partida" }));
    return screen.findByTestId(`character-row-${npcFixture.uuid}`);
  };
  const dragCandidate = (row: HTMLElement) => {
    fireEvent.pointerDown(row, { pointerId: 1, button: 0, pointerType: "mouse", clientX: 10, clientY: 10 });
    fireEvent.pointerMove(window, { pointerId: 1, pointerType: "mouse", clientX: 40, clientY: 40 });
  };
  const withCampaignNpc = () =>
    server.use(
      http.get(`${baseUrl}/campaigns/:id`, () =>
        HttpResponse.json({ campaign: campaignWithNpcsApi([npcFixture]) }),
      ),
    );

  describe("the drop tab on the stage edge during a drag", () => {
    const dropTabName = "Soltar em Personagens";

    it("shows while a candidate card is dragged with the aside closed, and drops on it send add_npc", async () => {
      withCampaignNpc();
      renderWithProviders(<GameMasterPage token="fake-jwt-token" matchId="match-1" campaignId="campaign-1" />);
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      expect(screen.queryByRole("button", { name: dropTabName })).not.toBeInTheDocument();
      dragCandidate(await openCandidates());
      const tab = await screen.findByRole("button", { name: dropTabName });
      fireEvent.pointerUp(tab);
      expect(ws.sent("add_npc")).toEqual([{ characterSheetUuid: npcFixture.uuid }]);
      expect(screen.queryByRole("button", { name: dropTabName })).not.toBeInTheDocument();
    });

    it("slides out when the drag ends: still mounted, but no longer a drop target, until animationend", async () => {
      withCampaignNpc();
      renderWithProviders(<GameMasterPage token="fake-jwt-token" matchId="match-1" campaignId="campaign-1" />);
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      dragCandidate(await openCandidates());
      expect(await screen.findByRole("button", { name: dropTabName })).toBeInTheDocument();
      fireEvent.pointerCancel(window);
      const leaving = document.querySelector("button[data-closing]") as HTMLElement;
      expect(leaving).toHaveTextContent("👥");
      expect(leaving).not.toHaveAttribute("data-aside-drop-tab");
      expect(leaving).toHaveAttribute("inert");
      fireEvent.animationEnd(leaving);
      expect(document.querySelector("button[data-closing]")).toBeNull();
      expect(ws.sent("add_npc")).toEqual([]);
    });

    it("hides on pointercancel and sends nothing", async () => {
      withCampaignNpc();
      renderWithProviders(<GameMasterPage token="fake-jwt-token" matchId="match-1" campaignId="campaign-1" />);
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      dragCandidate(await openCandidates());
      expect(await screen.findByRole("button", { name: dropTabName })).toBeInTheDocument();
      fireEvent.pointerCancel(window);
      expect(screen.queryByRole("button", { name: dropTabName })).not.toBeInTheDocument();
      expect(ws.sent("add_npc")).toEqual([]);
    });

    it("dwelling on the tab opens the Personagens list and moving off it closes it again", async () => {
      withCampaignNpc();
      renderWithProviders(<GameMasterPage token="fake-jwt-token" matchId="match-1" campaignId="campaign-1" />);
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      dragCandidate(await openCandidates());
      const tab = await screen.findByRole("button", { name: dropTabName });
      expect(screen.getByTestId("match-aside")).toHaveAttribute("data-open", "false");
      fireEvent.pointerMove(tab, { pointerId: 1, pointerType: "mouse", clientX: 380, clientY: 400 });
      await waitFor(() => expect(screen.getByTestId("match-aside")).toHaveAttribute("data-open", "true"));
      expect(screen.queryByRole("button", { name: dropTabName })).not.toBeInTheDocument();
      // Dentro da carência de abertura, sair do alvo não fecha (a tremida do dedo não pode desfazer o peek).
      fireEvent.pointerMove(screen.getByRole("banner"), { pointerId: 1, pointerType: "mouse", clientX: 100, clientY: 10 });
      expect(screen.getByTestId("match-aside")).toHaveAttribute("data-open", "true");
      await new Promise((r) => setTimeout(r, MOTION_OPEN_MS + 2 * MOTION_FALLBACK_MS + 20));
      fireEvent.pointerMove(screen.getByRole("banner"), { pointerId: 1, pointerType: "mouse", clientX: 101, clientY: 10 });
      await waitFor(() => expect(screen.getByTestId("match-aside")).toHaveAttribute("data-open", "false"));
      expect(await screen.findByRole("button", { name: dropTabName })).toBeInTheDocument();
    });

    it("does not show with the Personagens list already on screen", async () => {
      mockScreen({ width: 1400, height: 900 });
      withCampaignNpc();
      renderWithProviders(<GameMasterPage token="fake-jwt-token" matchId="match-1" campaignId="campaign-1" />);
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      act(() => asideTab("Personagens").click());
      await user.click(await screen.findByRole("button", { name: "Adicionar à partida" }));
      dragCandidate(await screen.findByTestId(`character-row-${npcFixture.uuid}`));
      expect(screen.getByTestId("map-stub")).toHaveAttribute("data-placing-npc-id", npcFixture.uuid);
      expect(screen.queryByRole("button", { name: dropTabName })).not.toBeInTheDocument();
    });
  });

  it("add-to-match button reveals campaign NPC cards", async () => {
    withCampaignNpc();
    renderWithProviders(
      <GameMasterPage token="fake-jwt-token" matchId="match-1" campaignId="campaign-1" />,
    );
    const ws = await waitForSocket();
    openWithServerBoard(ws);
    act(() => screen.getByRole("button", { name: "Ver histórico" }).click());
    act(() => asideTab("Personagens").click());
    const toggle = await screen.findByRole("button", { name: "Adicionar à partida" });
    // Fechada, os cards nem existem: não são alvo de toque nem de leitor de tela.
    expect(screen.queryByTestId(`character-row-${npcFixture.uuid}`)).not.toBeInTheDocument();
    await user.click(toggle);
    const row = await screen.findByTestId(`character-row-${npcFixture.uuid}`);
    expect(row.closest("[inert]")).toBeNull();
    expect(row).toHaveTextContent(npcFixture.nickName);
  });

  it("dropping a candidate card on the characters list sends add_npc", async () => {
    withCampaignNpc();
    renderWithProviders(
      <GameMasterPage token="fake-jwt-token" matchId="match-1" campaignId="campaign-1" />,
    );
    const ws = await waitForSocket();
    openWithServerBoard(ws);
    const row = await openCandidates();
    dragCandidate(row);
    expect(screen.getByTestId("map-stub")).toHaveAttribute("data-placing-npc-id", npcFixture.uuid);
    // Soltar sobre a lista: o card de um participante dela marca "sobre a lista".
    fireEvent.pointerUp(await screen.findByTestId("character-row-c1"));
    expect(ws.sent("add_npc")).toEqual([{ characterSheetUuid: npcFixture.uuid }]);
    expect(screen.getByTestId("map-stub")).toHaveAttribute("data-placing-npc-id", "");
  });

  it("dropping a candidate card elsewhere sends nothing", async () => {
    withCampaignNpc();
    renderWithProviders(
      <GameMasterPage token="fake-jwt-token" matchId="match-1" campaignId="campaign-1" />,
    );
    const ws = await waitForSocket();
    openWithServerBoard(ws);
    dragCandidate(await openCandidates());
    fireEvent.pointerUp(screen.getByRole("banner"));
    expect(ws.sent("add_npc")).toEqual([]);
    expect(screen.getByTestId("map-stub")).toHaveAttribute("data-placing-npc-id", "");
  });

  it("clears a candidate drag released with no map stage mounted and a later list click sends nothing", async () => {
    withCampaignNpc();
    renderWithProviders(
      <GameMasterPage token="fake-jwt-token" matchId="match-1" campaignId="campaign-1" />,
    );
    const ws = await waitForSocket();
    // Sem map_full_state: o tabuleiro não chegou, nenhum placer montado.
    act(() => ws.onopen?.());
    expect(screen.queryByTestId("map-stub")).not.toBeInTheDocument();
    const row = await openCandidates();
    dragCandidate(row);
    // Solta sobre o aviso do tabuleiro (dentro do canvas, onde não há placer).
    const notice = (await screen.findAllByText(/tabuleiro|conect|Carregando/i)).find((el) => el.closest("main, [class]") && !el.closest("[data-add-npc]") && !el.closest("header"));
    fireEvent.pointerUp(notice!);
    // Uma segunda soltura sobre a lista não pode achar o ouvinte ainda armado.
    fireEvent.pointerUp(await screen.findByTestId("character-row-c1"));
    expect(ws.sent("add_npc")).toEqual([]);
  });

  it("clears a candidate drag on pointercancel", async () => {
    withCampaignNpc();
    renderWithProviders(
      <GameMasterPage token="fake-jwt-token" matchId="match-1" campaignId="campaign-1" />,
    );
    const ws = await waitForSocket();
    openWithServerBoard(ws);
    dragCandidate(await openCandidates());
    expect(screen.getByTestId("map-stub")).toHaveAttribute("data-placing-npc-id", npcFixture.uuid);
    fireEvent.pointerCancel(window);
    expect(screen.getByTestId("map-stub")).toHaveAttribute("data-placing-npc-id", "");
  });

  it("releasing a candidate drag on the add-to-match block does not send add_npc", async () => {
    withCampaignNpc();
    renderWithProviders(
      <GameMasterPage token="fake-jwt-token" matchId="match-1" campaignId="campaign-1" />,
    );
    const ws = await waitForSocket();
    openWithServerBoard(ws);
    const row = await openCandidates();
    const addButton = screen.getByRole("button", { name: "Adicionar à partida" });
    dragCandidate(row);
    // jsdom não tem elementFromPoint: o alvo do evento conta como o ponto da soltura.
    fireEvent.pointerUp(addButton);
    expect(ws.sent("add_npc")).toEqual([]);
  });

  it("F2: npc_added rebusca os participantes", async () => {
    let calls = 0;
    server.use(
      http.get(`${baseUrl}/matches/:id/participants`, () => {
        calls += 1;
        return HttpResponse.json({ participants: participantsFixture });
      }),
    );
    renderMasterPage();
    const ws = await waitForSocket();
    openWithServerBoard(ws);
    await vi.waitFor(() => expect(calls).toBe(1));

    act(() => { ws.emit("npc_added", { characterId: "npc-x" }); });
    await vi.waitFor(() => expect(calls).toBe(2));
  });

  it("F2: peça de não-participante rebusca uma vez só", async () => {
    let calls = 0;
    server.use(
      http.get(`${baseUrl}/matches/:id/participants`, () => {
        calls += 1;
        return HttpResponse.json({ participants: participantsFixture });
      }),
    );
    renderMasterPage();
    const ws = await waitForSocket();
    openWithServerBoard(ws, [
      ...piecesFixture,
      {
        id: "p-orfao",
        characterId: "npc-orfao",
        coord: { slot: { kind: "square", col: 5, row: 5 }, z: 0 },
        visible: true,
      },
    ]);
    await vi.waitFor(() => expect(calls).toBe(2));

    // Outro re-render (ex.: bars_updated) não deve disparar uma segunda rebusca da mesma peça.
    act(() => { ws.emit("bars_updated", { seq: 1, bars: [] }); });
    expect(calls).toBe(2);
  });

  it("F2: npc_already_in_match não aparece como erro", async () => {
    server.use(
      http.get(`${baseUrl}/campaigns/:id`, () =>
        HttpResponse.json({ campaign: campaignWithNpcsApi([npcFixture]) }),
      ),
    );
    renderWithProviders(
      <GameMasterPage token="fake-jwt-token" matchId="match-1" campaignId="campaign-1" />,
    );
    const ws = await waitForSocket();
    openWithServerBoard(ws);

    dragCandidate(await openCandidates());
    fireEvent.pointerUp(await screen.findByTestId("character-row-c1"));
    act(() => { ws.emit("error", { code: "npc_already_in_match", message: "npc already in match" }); });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });


  it("keeps scene, end-match and turn buttons out of the header", async () => {
    renderMasterPage();
    const ws = await waitForSocket();
    openWithServerBoard(ws);
    const header = screen.getByRole("banner");
    for (const name of ["Nova cena", "Encerrar partida", "Abrir próxima", "Encerrar rodada", "Fechar turno"]) {
      expect(within(header).queryByRole("button", { name })).not.toBeInTheDocument();
    }
  });

  it("labels the header round switch 'Round'", async () => {
    renderMasterPage();
    const ws = await waitForSocket();
    openWithServerBoard(ws);
    const header = screen.getByRole("banner");
    expect(within(header).getByText("Round")).toBeInTheDocument();
    expect(within(header).getByRole("radiogroup", { name: "Round" })).toBeInTheDocument();
    expect(within(header).queryByText("Regime")).not.toBeInTheDocument();
  });

  it("puts Abrir próxima and Fechar turno at the top of the queue", async () => {
    renderMasterPage();
    const ws = await waitForSocket();
    openWithServerBoard(ws);
    await user.click(screen.getByRole("button", { name: /Fila/ }));
    expect(screen.getByRole("button", { name: "Abrir próxima" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Fechar turno" })).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Nova cena" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Encerrar partida" })).not.toBeInTheDocument();
  });

  it("titles the queue round switch 'Round' on a portrait phone", async () => {
    renderMasterPage();
    const ws = await waitForSocket();
    openWithServerBoard(ws);
    await user.click(screen.getByRole("button", { name: /Fila/ }));
    // O CSS esconde o bloco fora do celular em pé; no jsdom ele fica no DOM: um seletor no header e outro na fila.
    expect(screen.getAllByRole("radiogroup", { name: "Round" })).toHaveLength(2);
    expect(screen.getByRole("heading", { name: "Round" })).toBeInTheDocument();
  });

  it("shows the Partida tab with Nova cena, coming-soon groups and Encerrar partida", async () => {
    renderMasterPage();
    const ws = await waitForSocket();
    openWithServerBoard(ws);
    await openPartida();
    expect(screen.getByRole("button", { name: "Nova cena" })).toBeEnabled();
    expect(screen.getByRole("heading", { name: "Cena" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Revelar barras de vida e stamina/ })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Configurações da mesa/ })).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "De todos os personagens de jogador, para todos" })).toBeDisabled();
    expect(screen.getByRole("checkbox", { name: "De todos os NPCs" })).toBeDisabled();
    expect(screen.getAllByText("Em breve")).toHaveLength(2);
    expect(screen.getByRole("button", { name: "Encerrar partida" })).toBeInTheDocument();
  });

  it("F8: nova cena manda change_scene com a categoria minúscula", async () => {
    renderMasterPage();
    const ws = await waitForSocket();
    openWithServerBoard(ws);

    await openPartida();
    await user.click(screen.getByRole("button", { name: "Nova cena" }));
    await user.click(screen.getByRole("radio", { name: "Roleplay" }));
    await user.type(screen.getByLabelText("Descrição inicial"), "Taverna");
    await user.click(screen.getByRole("button", { name: "Trocar de cena" }));
    expect(ws.sent("change_scene")).toEqual([{ category: "roleplay", briefInitialDescription: "Taverna" }]);
  });

  it("shows a change_scene refusal only inside the open scene dialog, not in the stage banner", async () => {
    renderMasterPage();
    const ws = await waitForSocket();
    openWithServerBoard(ws);

    await openPartida();
    await user.click(screen.getByRole("button", { name: "Nova cena" }));
    await user.click(screen.getByRole("button", { name: "Trocar de cena" }));
    act(() => ws.emit("error", { code: "invalid_payload", message: "bad", sentType: "change_scene" }));
    expect(screen.getAllByText(/Não foi possível trocar de cena/)).toHaveLength(1);
    expect(within(screen.getByRole("dialog")).getByRole("alert")).toBeInTheDocument();
  });

  // D1 (deferred do Task 7): o diálogo fica sempre montado, então category/description
  // sobreviviam ao Cancelar — reabrir mostrava o que foi digitado da vez anterior.
  it("D1: cancelar e reabrir reseta a categoria e a descrição para os padrões", async () => {
    renderMasterPage();
    const ws = await waitForSocket();
    openWithServerBoard(ws);

    await openPartida();
    await user.click(screen.getByRole("button", { name: "Nova cena" }));
    await user.click(screen.getByRole("radio", { name: "Roleplay" }));
    await user.type(screen.getByLabelText("Descrição inicial"), "Taverna");
    await user.click(screen.getByRole("button", { name: "Cancelar" }));

    await user.click(screen.getByRole("button", { name: "Nova cena" }));
    expect(screen.getByLabelText("Descrição inicial")).toHaveValue("");
    expect(screen.getByRole("radio", { name: "Batalha" })).toBeChecked();
  });

  it("F8: com turno aberto, Nova cena fica desabilitado", async () => {
    renderMasterPage();
    const ws = await waitForSocket();
    openWithServerBoard(ws);
    act(() => { ws.emit("turn_opened", { turnId: "t1", actorId: "c1", actionId: "a1", actionType: "" }); });
    await openPartida();
    expect(screen.getByRole("button", { name: "Nova cena" })).toBeDisabled();
  });

  it("F3: tocar num card abre a ficha no painel, sem navegar", async () => {
    renderMasterPage();
    const ws = await waitForSocket();
    openWithServerBoard(ws);

    await user.click(await screen.findByRole("button", { name: "Ver histórico" }));
    await user.click(asideTab("Personagens"));
    await user.click(await screen.findByTestId("character-row-c1"));
    expect(await screen.findByTestId("match-sheet")).toBeInTheDocument();
    // a ficha abre na folha, fora do painel; em tela estreita (o jsdom é sempre estreito) a
    // gaveta cobre o mapa e fecha ao escolher o card
    expect(within(screen.getByTestId("match-sheet-zone")).getByTestId("match-sheet")).toBeInTheDocument();
    expect(screen.getByTestId("match-sheet-zone")).toHaveAttribute("data-open", "true");
    expect(screen.getByTestId("match-aside")).toHaveAttribute("data-open", "false");
    // o painel não mudou de seção por causa da ficha
    expect(screen.getByTestId("match-panel")).toHaveAttribute("data-open", "true");
    expect(railButton(/^Fila/)).toHaveAttribute("aria-pressed", "true");
  });
  it("Histórico que falha (depois da nova tentativa) avisa na aba", async () => {
    server.use(http.get(`${baseUrl}/matches/:id/history`, () => new HttpResponse(null, { status: 500 })));
    renderMasterPage();
    const ws = await waitForSocket();
    openWithServerBoard(ws);
    await user.click(await screen.findByRole("button", { name: "Ver histórico" }));

    expect(await screen.findByText("Não foi possível carregar o histórico.", undefined, { timeout: 5000 })).toBeInTheDocument();
  });

  // F4: o mestre também lê o Histórico do REST — o ao vivo por cima até o refetch, que o
  // `round_mode_changed` dispara (parte 2: o REST guarda a troca de regime em `events`).
  it("F4: o Histórico do mestre junta o turno do REST e o regime, que o refetch traz", async () => {
    let calls = 0;
    server.use(
      http.get(`${baseUrl}/matches/:id/history`, () => {
        calls++;
        return HttpResponse.json({
          scenes: [{
            uuid: "s1", category: "battle", briefDesc: "", createdAt: "2026-06-01T00:00:00Z",
            rounds: [{
              uuid: "r1", mode: "Race", createdAt: "2026-06-01T00:00:00Z",
              turns: [{
                uuid: "t1", createdAt: "2026-06-01T00:01:00Z", finishedAt: "2026-06-01T00:01:00Z",
                action: { uuid: "a1", actorId: "npc1", reactionKind: "", targetId: ["c1"], attack: { weapon: "Sword" } },
                resolution: {
                  isSettled: true,
                  targets: [{
                    targetId: "c1", avoided: false, defended: false, dodgeTotal: 0, defenseTotal: 0,
                    rawDamage: 4, defenseApplied: 0, projectedDamage: 4,
                  }],
                },
                masterActions: [],
              }],
              events: calls >= 2
                // Antes do turno de propósito: a linha ao vivo (00:02) fica DEPOIS dele — se ela
                // não saísse quando o REST chega, a contagem e a ordem denunciariam.
                ? [{ uuid: "e1", kind: "roundModeChanged", createdAt: "2026-06-01T00:00:30Z", payload: { from: "Race", to: "Free" } }]
                : [],
            }],
          }],
        });
      }),
    );
    renderMasterPage();
    const ws = await waitForSocket();
    openWithServerBoard(ws);
    await user.click(await screen.findByRole("button", { name: "Ver histórico" }));

    expect(await screen.findByText("Turno de Capanga — atacou Gon com Sword · Gon −4")).toBeInTheDocument();
    const before = calls;
    const texts = () => screen.getAllByTestId("event-row").map((r) => r.textContent);
    act(() => ws.emit("round_mode_changed", { mode: "Free" }, { timestamp: "2026-06-01T00:02:00Z" }));
    // Ao vivo, antes de o refetch responder: o regime na hora da mensagem, depois do turno.
    expect(texts()).toEqual([
      expect.stringContaining("Cena: Batalha"),
      expect.stringContaining("Turno de Capanga"),
      expect.stringContaining("Regime: Livre"),
    ]);
    await vi.waitFor(() => expect(calls).toBe(before + 1));
    // O REST chegou: a linha ao vivo saiu e a do REST ocupa a hora gravada, antes do turno.
    await vi.waitFor(() => expect(texts()).toEqual([
      expect.stringContaining("Cena: Batalha"),
      expect.stringContaining("Regime: Livre"),
      expect.stringContaining("Turno de Capanga"),
    ]));
  });

  // F5: status no Histórico e o "Revelar" do mestre (R16–R19).
  describe("F5: status in the Histórico and Revelar", () => {
    const status = (uuid: string, at: string, effect: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({
      uuid, change: "applied", characterId: "c1", happenedAt: at,
      statusEffect: { id: `eff-${uuid}`, kind: "stunned", params: {}, appliedAt: at, ...effect }, ...extra,
    });
    const historyWith = (build: (calls: number) => { events?: unknown[]; turns?: unknown[] }, characters: unknown = {}) => {
      const state = { calls: 0 };
      server.use(
        http.get(`${baseUrl}/matches/:id/history`, () => {
          state.calls++;
          const { events = [], turns = [] } = build(state.calls);
          return HttpResponse.json({
            characters,
            scenes: [{
              uuid: "s1", category: "battle", briefDesc: "", createdAt: "2026-06-01T00:00:00Z",
              rounds: [{ uuid: "r1", mode: "Free", createdAt: "2026-06-01T00:00:00Z", turns, events }],
            }],
          });
        }),
      );
      return state;
    };
    const roundEvent = (ev: ReturnType<typeof status>) => ({ uuid: `re-${ev.uuid}`, kind: "statusEffect", createdAt: ev.happenedAt, statusEffect: ev });
    const openHistory = async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      await user.click(await screen.findByRole("button", { name: "Ver histórico" }));
      return ws;
    };

    it("shows status events with names from the history characters; Revelar only on a not public, not revealed one", async () => {
      historyWith(() => ({
        events: [
          roundEvent(status("u1", "2026-06-01T00:01:00Z", { public: false }, { revealed: false })),
          roundEvent(status("u2", "2026-06-01T00:02:00Z", { kind: "hidden", public: false }, { revealed: true, characterId: "ghost" })),
          roundEvent(status("u3", "2026-06-01T00:03:00Z", { kind: "prone", public: true }, { revealed: false })),
          roundEvent(status("u4", "2026-06-01T00:04:00Z", { kind: "dead", public: false }, { revealed: false })),
        ],
      }), { ghost: { nickName: "Fantasma" } });
      await openHistory();

      expect(await screen.findByText("Gon ficou atordoado.")).toBeInTheDocument();
      const rows = screen.getAllByTestId("event-row").filter((r) => r.dataset.kind === "status");
      expect(rows.map((r) => r.textContent)).toEqual([
        "Gon ficou atordoado.Revelar",
        "Fantasma ficou escondido.revelado",
        "Gon ficou caído.",
        "Gon morreu.",
      ]);
      expect(screen.getAllByRole("button", { name: "Revelar" })).toHaveLength(1);
    });

    it("a turn with concealedBy shows the Escondido mark and one Revelar per effect, named when there is more than one", async () => {
      const hidden = status("h1", "2026-06-01T00:00:30Z", { id: "hid-1", kind: "hidden", public: false }, { characterId: "npc1", revealed: false });
      historyWith(() => ({
        events: [roundEvent(hidden)],
        turns: [{
          uuid: "t1", createdAt: "2026-06-01T00:01:00Z", finishedAt: "2026-06-01T00:01:00Z",
          action: { uuid: "a1", actorId: "npc1", reactionKind: "" }, masterActions: [], statusEffects: [],
          concealedBy: ["hid-1", "hid-2"],
        }],
      }));
      await openHistory();

      const card = (await screen.findAllByTestId("event-row")).find((r) => r.dataset.kind === "turn")!;
      expect(within(card).getByText("Escondido")).toBeInTheDocument();
      // hid-1 é do Capanga (pelo evento do histórico); hid-2 ninguém sabe de quem é.
      expect(within(card).getByRole("button", { name: "Revelar Capanga" })).toBeInTheDocument();
      expect(within(card).getByRole("button", { name: "Revelar" })).toBeInTheDocument();
    });

    it("clicking Revelar on a concealedBy turn posts the id of that effect", async () => {
      const hidden = status("h1", "2026-06-01T00:00:30Z", { id: "hid-1", kind: "hidden", public: false }, { characterId: "npc1", revealed: false });
      historyWith(() => ({
        events: [roundEvent(hidden)],
        turns: [{
          uuid: "t1", createdAt: "2026-06-01T00:01:00Z", finishedAt: "2026-06-01T00:01:00Z",
          action: { uuid: "a1", actorId: "npc1", reactionKind: "" }, masterActions: [], statusEffects: [],
          concealedBy: ["hid-1", "hid-2"],
        }],
      }));
      const posted: string[] = [];
      server.use(
        http.post(`${baseUrl}/matches/:id/status-effects/:effectId/reveal`, ({ params }) => {
          posted.push(params.effectId as string);
          return new HttpResponse(null, { status: 204 });
        }),
      );
      await openHistory();
      const turnCard = async () => (await screen.findAllByTestId("event-row")).find((r) => r.dataset.kind === "turn")!;

      await user.click(within(await turnCard()).getByRole("button", { name: "Revelar Capanga" }));
      await user.click(within(screen.getByRole("dialog", { name: "Revelar para todos?" })).getByRole("button", { name: "Revelar" }));
      await waitFor(() => expect(posted).toEqual(["hid-1"]));
      await waitFor(() => expect(screen.queryByRole("dialog", { name: "Revelar para todos?" })).not.toBeInTheDocument());

      await user.click(within(await turnCard()).getByRole("button", { name: "Revelar" }));
      await user.click(within(screen.getByRole("dialog", { name: "Revelar para todos?" })).getByRole("button", { name: "Revelar" }));
      await waitFor(() => expect(posted).toEqual(["hid-1", "hid-2"]));
    });

    it("status events inside a turn show as details, with their own Revelar", async () => {
      historyWith(() => ({
        turns: [{
          uuid: "t1", createdAt: "2026-06-01T00:01:00Z", finishedAt: "2026-06-01T00:01:00Z",
          action: { uuid: "a1", actorId: "npc1", reactionKind: "" }, masterActions: [],
          statusEffects: [status("u1", "2026-06-01T00:00:50Z", { public: false }, { revealed: false })],
        }],
      }));
      await openHistory();

      const card = (await screen.findAllByTestId("event-row")).find((r) => r.dataset.kind === "turn")!;
      expect(within(card).getByText("Gon ficou atordoado.")).toBeInTheDocument();
      expect(within(card).getByRole("button", { name: "Revelar" })).toBeInTheDocument();
    });

    it("Revelar asks for confirmation, posts the reveal and rereads the history", async () => {
      const state = historyWith((calls) => ({
        events: [roundEvent(status("u1", "2026-06-01T00:01:00Z", { id: "eff-1", public: false }, { revealed: calls >= 2 }))],
      }));
      let posted: string | undefined;
      server.use(
        http.post(`${baseUrl}/matches/:id/status-effects/:effectId/reveal`, ({ params }) => {
          posted = params.effectId as string;
          return new HttpResponse(null, { status: 204 });
        }),
      );
      await openHistory();
      await user.click(await screen.findByRole("button", { name: "Revelar" }));

      const dialog = screen.getByRole("dialog", { name: "Revelar para todos?" });
      expect(within(dialog).getByText("Todos passam a ver isso no histórico, inclusive quem não estava vendo. Não se desfaz.")).toBeInTheDocument();
      expect(posted).toBeUndefined();
      await user.click(within(dialog).getByRole("button", { name: "Revelar" }));

      await waitFor(() => expect(posted).toBe("eff-1"));
      await waitFor(() => expect(screen.queryByRole("dialog", { name: "Revelar para todos?" })).not.toBeInTheDocument());
      expect(await screen.findByText("revelado")).toBeInTheDocument();
      expect(state.calls).toBeGreaterThanOrEqual(2);
      expect(screen.queryByRole("button", { name: "Revelar" })).not.toBeInTheDocument();
    });

    it("while the reveal is being sent it shows Revelando…, locks both buttons and ignores the backdrop", async () => {
      historyWith(() => ({ events: [roundEvent(status("u1", "2026-06-01T00:01:00Z", { id: "eff-1", public: false }, { revealed: false }))] }));
      let release!: () => void;
      const gate = new Promise<void>((resolve) => { release = resolve; });
      server.use(
        http.post(`${baseUrl}/matches/:id/status-effects/:effectId/reveal`, async () => {
          await gate;
          return new HttpResponse(null, { status: 204 });
        }),
      );
      await openHistory();
      await user.click(await screen.findByRole("button", { name: "Revelar" }));
      const dialog = screen.getByRole("dialog", { name: "Revelar para todos?" });
      await user.click(within(dialog).getByRole("button", { name: "Revelar" }));

      const sending = await within(dialog).findByRole("button", { name: "Revelando…" });
      expect(sending).toBeDisabled();
      expect(within(dialog).getByRole("button", { name: "Cancelar" })).toBeDisabled();
      // O fundo (o pai do diálogo) não fecha enquanto envia.
      await user.click(dialog.parentElement!);
      expect(screen.getByRole("dialog", { name: "Revelar para todos?" })).toBeInTheDocument();

      release();
      await waitFor(() => expect(screen.queryByRole("dialog", { name: "Revelar para todos?" })).not.toBeInTheDocument());
    });

    it("Cancelar closes the dialog without posting", async () => {
      historyWith(() => ({ events: [roundEvent(status("u1", "2026-06-01T00:01:00Z", { public: false }, { revealed: false }))] }));
      const post = vi.fn();
      server.use(http.post(`${baseUrl}/matches/:id/status-effects/:effectId/reveal`, () => { post(); return new HttpResponse(null, { status: 204 }); }));
      await openHistory();
      await user.click(await screen.findByRole("button", { name: "Revelar" }));
      await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Cancelar" }));

      expect(screen.queryByRole("dialog", { name: "Revelar para todos?" })).not.toBeInTheDocument();
      expect(post).not.toHaveBeenCalled();
    });

    it("a refusal shows the server detail inside the dialog, which stays open", async () => {
      historyWith(() => ({ events: [roundEvent(status("u1", "2026-06-01T00:01:00Z", { public: false }, { revealed: false }))] }));
      server.use(
        http.post(`${baseUrl}/matches/:id/status-effects/:effectId/reveal`, () =>
          HttpResponse.json({ detail: "Esse efeito não está mais no personagem." }, { status: 404 }),
        ),
      );
      await openHistory();
      await user.click(await screen.findByRole("button", { name: "Revelar" }));
      const dialog = screen.getByRole("dialog", { name: "Revelar para todos?" });
      await user.click(within(dialog).getByRole("button", { name: "Revelar" }));

      expect(await within(dialog).findByRole("alert")).toHaveTextContent("Esse efeito não está mais no personagem.");
      expect(within(dialog).getByRole("button", { name: "Revelar" })).toBeEnabled();
    });
  });

  // F12: Arrumar envia a alteração direto. O tabuleiro só muda com o retorno do servidor.
  describe("F12: Arrumar o tabuleiro", () => {
    const mapStub = () => screen.getByTestId("map-stub");
    const dialog = () => screen.queryByRole("dialog", { name: "Arrumar o tabuleiro" });
    const enterArrange = () => act(() => screen.getByRole("button", { name: "Arrumar" }).click());

    it("entrar no modo torna todas as peças arrastáveis, solta o ator e mostra o painel; Esc sai", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      act(() => screen.getByTestId("select-actor-npc1").click());
      expect(mapStub()).toHaveAttribute("data-has-long-press", "true");

      enterArrange();
      expect(screen.getByRole("button", { name: "Arrumar" })).toHaveAttribute("aria-pressed", "true");
      expect(JSON.parse(mapStub().getAttribute("data-draggable-piece-ids") ?? "[]")).toEqual(["piece-c1", "piece-npc1"]);
      expect(mapStub()).toHaveAttribute("data-has-long-press", "false");
      expect(screen.getByText("Arrumar o tabuleiro")).toBeInTheDocument();
      // o ator foi solto: o compositor sumiu
      expect(screen.queryByRole("button", { name: /declarar/i })).not.toBeInTheDocument();

      await user.keyboard("{Escape}");
      expect(screen.getByRole("button", { name: "Arrumar" })).toHaveAttribute("aria-pressed", "false");
      expect(mapStub()).toHaveAttribute("data-draggable-piece-ids", "[]");
      expect(screen.queryByText("Arrumar o tabuleiro")).not.toBeInTheDocument();
    });

    it("sends the move immediately and stays in arrange mode until toggled off", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      enterArrange();

      act(() => screen.getByTestId("move-piece-piece-c1").click());
      expect(ws.sent("enqueue_master_action")).toEqual([{ targetIds: ["c1"], move: { position: [2, 2, 0] } }]);
      expect(dialog()).not.toBeInTheDocument();
      expect(mapStub()).toHaveAttribute("data-intent-preview", "");
      expect(screen.getByRole("button", { name: "Arrumar" })).toHaveAttribute("aria-pressed", "true");
      await user.click(screen.getByRole("button", { name: "Arrumar" }));
      expect(screen.getByRole("button", { name: "Arrumar" })).toHaveAttribute("aria-pressed", "false");
    });

    it("opens the characters tab when entering arrange mode on an empty board", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws, []);
      enterArrange();

      expect(await screen.findByTestId("character-row-c1")).toHaveTextContent("Fora do mapa");
      expect(screen.getByRole("button", { name: "Ocultar histórico" })).toBeInTheDocument();
    });

    it("keeps a closed drawer closed on a populated board", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      enterArrange();

      expect(screen.getByRole("button", { name: "Ver histórico" })).toBeInTheDocument();
    });

    it("switches an already open history column to characters", async () => {
      mockScreen({ width: 1400, height: 900 });
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      expect(screen.getByRole("button", { name: "Ocultar histórico" })).toBeInTheDocument();
      enterArrange();

      expect(await within(screen.getByTestId("match-aside")).findByTestId("character-row-c1")).toBeInTheDocument();
    });

    it("places off-board characters from the picker immediately and excludes outsiders", async () => {
      server.use(
        http.get(`${baseUrl}/campaigns/:id`, () =>
          HttpResponse.json({
            campaign: campaignWithNpcsApi(
              [npcFixture],
              [{ ...npcFixture, uuid: "pc-out", nickName: "Leorio", playerUuid: "user-9" }],
            ),
          }),
        ),
      );
      renderWithProviders(
        <GameMasterPage token="fake-jwt-token" matchId="match-1" campaignId="campaign-1" />,
      );
      const ws = await waitForSocket();
      openWithServerBoard(ws, [piecesFixture[0]]);
      enterArrange();

      const placeList = await screen.findByRole("group", { name: "Pôr no mapa" });
      await within(placeList).findByRole("button", { name: npcFixture.nickName });
      expect(within(placeList).getByRole("button", { name: "Capanga" })).toBeInTheDocument();
      expect(within(placeList).queryByRole("button", { name: "Gon" })).not.toBeInTheDocument();
      expect(within(placeList).queryByRole("button", { name: "Leorio" })).not.toBeInTheDocument();

      await user.click(within(placeList).getByRole("button", { name: "Capanga" }));
      expect(mapStub()).toHaveAttribute("data-placing-npc-id", "npc1");
      await user.click(screen.getByTestId("place-slot"));
      expect(dialog()).not.toBeInTheDocument();
      expect(ws.sent("enqueue_master_action")).toEqual([{ targetIds: ["npc1"], move: { position: [3, 5, 0] } }]);
      expect(mapStub()).toHaveAttribute("data-placing-npc-id", "");
    });

    it("places a campaign NPC by id even before they join the match", async () => {
      server.use(
        http.get(`${baseUrl}/campaigns/:id`, () =>
          HttpResponse.json({ campaign: campaignWithNpcsApi([npcFixture]) }),
        ),
      );
      renderWithProviders(
        <GameMasterPage token="fake-jwt-token" matchId="match-1" campaignId="campaign-1" />,
      );
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      enterArrange();

      await user.click(await screen.findByRole("button", { name: npcFixture.nickName }));
      await user.click(screen.getByTestId("place-slot"));
      expect(dialog()).not.toBeInTheDocument();
      expect(ws.sent("enqueue_master_action")).toEqual([{ targetIds: [npcFixture.uuid], move: { position: [3, 5, 0] } }]);
    });

    it("removes a selected piece immediately but waits for the server to update the board", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      enterArrange();
      expect(screen.queryByRole("button", { name: "Tirar do mapa" })).not.toBeInTheDocument();

      act(() => screen.getByTestId("select-actor-c1").click());
      expect(mapStub()).toHaveAttribute("data-selected-piece-id", "piece-c1");
      await user.click(screen.getByRole("button", { name: "Tirar do mapa" }));
      expect(dialog()).not.toBeInTheDocument();
      expect(ws.sent("enqueue_master_action")).toEqual([{ targetIds: ["c1"], remove: {} }]);
      expect(screen.getByTestId("select-actor-c1")).toBeInTheDocument();
      act(() => ws.emit("piece_removed", { pieceId: "piece-c1" }));
      expect(screen.queryByTestId("select-actor-c1")).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Arrumar" })).toHaveAttribute("aria-pressed", "true");
    });

    it("keeps arrange mode through a reconnect without resending the previous command", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      enterArrange();

      act(() => screen.getByTestId("move-piece-piece-c1").click());
      act(() => ws.emit("match_full_state", { roundMode: "", bars: { seq: 0, prices: null, characters: null, order: null } }));
      expect(dialog()).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Arrumar" })).toHaveAttribute("aria-pressed", "true");
      expect(ws.sent("enqueue_master_action")).toHaveLength(1);
    });

    it("fora do modo, soltar e pôr não fazem nada", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      act(() => screen.getByTestId("move-piece-piece-c1").click());
      act(() => screen.getByTestId("place-slot").click());
      expect(dialog()).not.toBeInTheDocument();
      expect(ws.sent("enqueue_master_action")).toEqual([]);
    });
    // ─── Arrastar o card de quem está fora do mapa ───────────────────────────
    describe("arrastar o card ao mapa", () => {
      const dragCard = (id: string) => {
        const row = screen.getByTestId(`character-row-${id}`);
        fireEvent.pointerDown(row, { pointerId: 1, button: 0, pointerType: "mouse", clientX: 10, clientY: 10 });
        fireEvent.pointerMove(window, { pointerId: 1, pointerType: "mouse", clientX: 40, clientY: 40 });
      };

      it("places a character dragged from the list without confirmation while arranging", async () => {
        renderMasterPage();
        const ws = await waitForSocket();
        openWithServerBoard(ws, [piecesFixture[0]]);
        await user.click(await screen.findByRole("button", { name: "Ver histórico" }));
        enterArrange();
        await screen.findByTestId("character-row-npc1");

        dragCard("npc1");
        await user.click(screen.getByTestId("place-slot"));
        expect(dialog()).not.toBeInTheDocument();
        expect(ws.sent("enqueue_master_action")).toEqual([{ targetIds: ["npc1"], move: { position: [3, 5, 0] } }]);
        expect(screen.queryByTestId("select-actor-npc1")).not.toBeInTheDocument();
        act(() => ws.emit("piece_moved", {
          pieceId: "piece-npc1", characterId: "npc1", slot: { kind: "square", col: 3, row: 5 }, visible: true,
        }));
        expect(screen.getByTestId("select-actor-npc1")).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Arrumar" })).toHaveAttribute("aria-pressed", "true");
      });

      it("cancels an unconfirmed card placement outside arrange mode on dismissal or reconnect", async () => {
        renderMasterPage();
        const ws = await waitForSocket();
        openWithServerBoard(ws, [piecesFixture[0]]);
        await user.click(await screen.findByRole("button", { name: "Ver histórico" }));
        await user.click(asideTab("Personagens"));
        await screen.findByTestId("character-row-npc1");

        dragCard("npc1");
        await user.click(screen.getByTestId("place-slot"));
        await user.click(screen.getByRole("button", { name: "Cancelar" }));
        expect(dialog()).not.toBeInTheDocument();
        dragCard("npc1");
        await user.click(screen.getByTestId("place-slot"));
        expect(dialog()).toBeInTheDocument();
        act(() => ws.emit("match_full_state", { roundMode: "", bars: { seq: 0, prices: null, characters: null, order: null } }));
        expect(dialog()).not.toBeInTheDocument();
        expect(ws.sent("enqueue_master_action")).toEqual([]);
      });

      it("fora do modo Arrumar: arrastar o card de quem não tem peça arma o pôr e confirma pelo mesmo diálogo", async () => {
        renderMasterPage();
        const ws = await waitForSocket();
        openWithServerBoard(ws, [piecesFixture[0]]);
        await user.click(await screen.findByRole("button", { name: "Ver histórico" }));
        await user.click(asideTab("Personagens"));
        expect(await screen.findByTestId("character-row-npc1")).toHaveTextContent("Fora do mapa");
        expect(screen.getByTestId("character-row-c1")).not.toHaveTextContent("Fora do mapa");

        dragCard("npc1");
        expect(mapStub()).toHaveAttribute("data-placing-npc-id", "npc1");
        expect(mapStub()).toHaveAttribute("data-has-placement-cancel", "true");
        // com o card na mão nenhuma peça arrasta
        expect(mapStub()).toHaveAttribute("data-draggable-piece-ids", "[]");

        await user.click(screen.getByTestId("place-slot"));
        expect(mapStub()).toHaveAttribute("data-placing-npc-id", "");
        expect(dialog()).toHaveTextContent("Pôr Capanga em coluna 4, linha 6?");
        expect(mapStub().getAttribute("data-intent-preview")).toContain('"to"');
        expect(ws.sent("enqueue_master_action")).toEqual([]);

        await user.click(screen.getByRole("button", { name: "Confirmar" }));
        expect(ws.sent("enqueue_master_action")).toEqual([{ targetIds: ["npc1"], move: { position: [3, 5, 0] } }]);
      });

      it("dropping a campaign NPC candidate on the map asks to place it", async () => {
        server.use(
          http.get(`${baseUrl}/campaigns/:id`, () =>
            HttpResponse.json({ campaign: campaignWithNpcsApi([npcFixture]) }),
          ),
        );
        renderWithProviders(
          <GameMasterPage token="fake-jwt-token" matchId="match-1" campaignId="campaign-1" />,
        );
        const ws = await waitForSocket();
        openWithServerBoard(ws, [piecesFixture[0]]);
        await user.click(await screen.findByRole("button", { name: "Ver histórico" }));
        await user.click(asideTab("Personagens"));
        await user.click(await screen.findByRole("button", { name: "Adicionar à partida" }));
        dragCard(npcFixture.uuid);
        expect(mapStub()).toHaveAttribute("data-placing-npc-id", npcFixture.uuid);
        await user.click(screen.getByTestId("place-slot"));
        expect(dialog()).toHaveTextContent(`Pôr ${npcFixture.nickName} em coluna 4, linha 6?`);
        await user.click(screen.getByRole("button", { name: "Confirmar" }));
        expect(ws.sent("enqueue_master_action")).toEqual([
          { targetIds: [npcFixture.uuid], move: { position: [3, 5, 0] } },
        ]);
      });

      it("soltar sobre um controle por cima do mapa não vira pôr", async () => {
        renderMasterPage();
        const ws = await waitForSocket();
        openWithServerBoard(ws, [piecesFixture[0]]);
        await user.click(await screen.findByRole("button", { name: "Ver histórico" }));
        await user.click(asideTab("Personagens"));
        await screen.findByTestId("character-row-npc1");
        dragCard("npc1");
        fireEvent.pointerUp(screen.getByRole("button", { name: "Enquadrar" }));
        act(() => screen.getByTestId("place-slot").click());
        expect(dialog()).not.toBeInTheDocument();
        expect(mapStub()).toHaveAttribute("data-placing-npc-id", "");
      });

      it("touch: the release counts where the finger is, not on the card that captured the pointer", async () => {
        renderMasterPage();
        const ws = await waitForSocket();
        openWithServerBoard(ws, [piecesFixture[0]]);
        await user.click(await screen.findByRole("button", { name: "Ver histórico" }));
        await user.click(asideTab("Personagens"));
        const row = await screen.findByTestId("character-row-npc1");
        dragCard("npc1");
        // No toque o navegador prende o ponteiro ao card (captura implícita): o pointerup chega
        // com target = card, mesmo com o dedo solto sobre o mapa.
        const slot = screen.getByTestId("place-slot");
        const original = document.elementFromPoint;
        document.elementFromPoint = () => slot;
        try {
          fireEvent.pointerUp(row, { pointerId: 1, pointerType: "touch", clientX: 300, clientY: 300 });
        } finally {
          document.elementFromPoint = original;
        }
        act(() => slot.click());
        expect(dialog()).toHaveTextContent("Pôr Capanga em coluna 4, linha 6?");
      });

      it("um clique simples no card continua abrindo a ficha", async () => {
        renderMasterPage();
        const ws = await waitForSocket();
        openWithServerBoard(ws, [piecesFixture[0]]);
        await user.click(await screen.findByRole("button", { name: "Ver histórico" }));
        await user.click(asideTab("Personagens"));
        await user.click(await screen.findByTestId("character-row-npc1"));
        expect(await screen.findByTestId("match-sheet")).toBeInTheDocument();
        expect(mapStub()).toHaveAttribute("data-placing-npc-id", "");
      });

      it("o card de quem já tem peça não arrasta", async () => {
        renderMasterPage();
        const ws = await waitForSocket();
        openWithServerBoard(ws, [piecesFixture[0]]);
        await user.click(await screen.findByRole("button", { name: "Ver histórico" }));
        await user.click(asideTab("Personagens"));
        await screen.findByTestId("character-row-c1");
        dragCard("c1");
        expect(mapStub()).toHaveAttribute("data-placing-npc-id", "");
      });
    });
    // ─── Follow-up (revisão da T17) ──────────────────────────────────────────
    it("chip armado: um toque num controle por cima do mapa não vira pôr e desarma", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws, [piecesFixture[0]]);
      enterArrange();
      await user.click(screen.getByRole("button", { name: "Capanga" }));
      expect(mapStub()).toHaveAttribute("data-placing-npc-id", "npc1");
      // arrastar e pôr na mesma soltura brigam: com o chip armado nada arrasta
      expect(mapStub()).toHaveAttribute("data-draggable-piece-ids", "[]");

      // O placer do Pixi escuta o pointerup na janela e só olha se ele caiu dentro da caixa
      // do canvas — o Enquadrar está dentro dela. O stub reproduz a chamada sem pointerup.
      fireEvent.pointerUp(screen.getByRole("button", { name: "Enquadrar" }));
      act(() => screen.getByTestId("place-slot").click());

      expect(dialog()).not.toBeInTheDocument();
      expect(mapStub()).toHaveAttribute("data-placing-npc-id", "");
      expect(ws.sent("enqueue_master_action")).toEqual([]);
    });

    it("does not send a move when dropped on the same slot", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws, [{ ...piecesFixture[0], coord: { slot: { kind: "square", col: 2, row: 2 }, z: 0 } }]);
      enterArrange();
      act(() => screen.getByTestId("move-piece-piece-c1").click());
      expect(dialog()).not.toBeInTheDocument();
      expect(ws.sent("enqueue_master_action")).toEqual([]);
    });

    it("Esc de outro diálogo ou de um campo de texto não sai do Arrumar", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      // Trocar de aba sai do Arrumar: abre o diálogo pela aba Partida e só então entra no modo.
      await openPartida();
      await user.click(screen.getByRole("button", { name: "Nova cena" }));
      enterArrange();
      await user.keyboard("{Escape}");
      expect(screen.getByRole("button", { name: "Arrumar" })).toHaveAttribute("aria-pressed", "true");
      await user.click(screen.getByRole("button", { name: "Cancelar" }));

      const input = document.createElement("input");
      document.body.append(input);
      input.focus();
      await user.keyboard("{Escape}");
      expect(screen.getByRole("button", { name: "Arrumar" })).toHaveAttribute("aria-pressed", "true");
      input.remove();
    });

    it("em grade hex, o move vai como [q, r, z]", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      // A grade é a do tabuleiro: hex no `map_full_state`, por mais que o mapa da campanha seja quadrado.
      openWithServerBoard(ws, [
        { id: "piece-c1", characterId: "c1", coord: { slot: { kind: "hex", q: 0, r: 0 } as never, z: 0 }, visible: true },
      ], [], { ...(mapApiFixture.grid as object), kind: "hex" });
      enterArrange();

      act(() => screen.getByTestId("move-piece-hex-piece-c1").click());
      expect(dialog()).not.toBeInTheDocument();
      expect(ws.sent("enqueue_master_action")).toEqual([{ targetIds: ["c1"], move: { position: [2, -1, 0] } }]);
    });

    it("does not send moves when the connection is unavailable", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      enterArrange();
      ws.readyState = 3;
      act(() => ws.onclose?.({ code: 1000 } as CloseEvent));
      act(() => screen.getByTestId("move-piece-piece-c1").click());

      expect(dialog()).not.toBeInTheDocument();
      expect(ws.sent("enqueue_master_action")).toEqual([]);
    });

    it("tocar num card de Personagens sai do Arrumar e mostra a ficha", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      enterArrange();

      await user.click(await screen.findByRole("button", { name: "Ver histórico" }));
      await user.click(asideTab("Personagens"));
      await user.click(await screen.findByTestId("character-row-c1"));

      expect(screen.getByRole("button", { name: "Arrumar" })).toHaveAttribute("aria-pressed", "false");
      expect(screen.queryByText("Arrumar o tabuleiro")).not.toBeInTheDocument();
      expect(await screen.findByTestId("match-sheet")).toBeInTheDocument();
    });

    it("escolher uma aba do rail sai do Arrumar e abre a aba", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      enterArrange();
      act(() => screen.getByTestId("move-piece-piece-c1").click());
      act(() => screen.getByRole("button", { name: "Agir" }).click());

      expect(screen.getByRole("button", { name: "Arrumar" })).toHaveAttribute("aria-pressed", "false");
      expect(screen.queryByText("Arrumar o tabuleiro")).not.toBeInTheDocument();
      expect(screen.getByText("Agir por")).toBeInTheDocument();
      expect(dialog()).not.toBeInTheDocument();
    });

    function expectSingleRemoval(ws: FakeWS) {
      expect(dialog()).not.toBeInTheDocument();
      expect(ws.sent("enqueue_master_action")).toEqual([{ targetIds: ["c1"], remove: {} }]);
      expect(screen.getByRole("button", { name: "Arrumar" })).toHaveAttribute("aria-pressed", "true");
    }

    it("removes once when the drop is reported by both the list and the map", async () => {
      const ws = await dragPieceOverOpenList();
      act(() => screen.getByTestId("drag-to-roster-piece-c1").click());
      expectSingleRemoval(ws);
    });

    async function dragPieceOverOpenList() {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      await user.click(await screen.findByRole("button", { name: "Ver histórico" }));
      await user.click(asideTab("Personagens"));
      await user.click(screen.getByRole("button", { name: "Arrumar" }));
      act(() => screen.getByTestId("drag-start-piece-c1").click());
      fireEvent.pointerUp(await within(screen.getByTestId("match-aside")).findByTestId("character-row-c1"));
      return ws;
    }

    it("dropping a piece on the open list removes once when the map reports a move", async () => {
      const ws = await dragPieceOverOpenList();
      act(() => screen.getByTestId("move-piece-piece-c1").click());
      expectSingleRemoval(ws);
    });

    it("dropping a piece on the open list removes once when the map reports nothing", async () => {
      const ws = await dragPieceOverOpenList();
      expectSingleRemoval(ws);
    });

    it("dropping a piece on the drop tab removes once even if the map reports a move", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      await user.click(screen.getByRole("button", { name: "Arrumar" }));
      act(() => screen.getByTestId("drag-start-piece-c1").click());
      fireEvent.pointerUp(await screen.findByRole("button", { name: "Soltar em Personagens" }));
      // A soltura na aba prevalece se a casa sob ela também estiver livre.
      act(() => screen.getByTestId("move-piece-piece-c1").click());
      expectSingleRemoval(ws);
    });

    it("dropping a piece on the drop tab removes once when the map reports nothing", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      await user.click(screen.getByRole("button", { name: "Arrumar" }));
      act(() => screen.getByTestId("drag-start-piece-c1").click());
      fireEvent.pointerUp(await screen.findByRole("button", { name: "Soltar em Personagens" }));
      expectSingleRemoval(ws);
    });

    it("tocar de novo na peça selecionada a solta", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      enterArrange();
      act(() => screen.getByTestId("select-actor-c1").click());
      expect(mapStub()).toHaveAttribute("data-selected-piece-id", "piece-c1");
      act(() => screen.getByTestId("select-actor-c1").click());
      expect(mapStub()).toHaveAttribute("data-selected-piece-id", "");
      expect(screen.queryByRole("button", { name: "Tirar do mapa" })).not.toBeInTheDocument();
    });
  });

  describe("F14: o mestre escolhe onde cai a fuga que falhou", () => {
    const mapStub = () => screen.getByTestId("map-stub");
    // Sem modal: a confirmação mora no mapa, no lugar da dica (MapPickConfirm).
    const dialog = () => screen.queryByRole("group", { name: "Confirmar a casa escolhida" });
    const chooseFall = () =>
      act(() => within(screen.getByTestId("queue-open")).getByRole("button", { name: "Escolher onde cai" }).click());

    /** O Capanga ataca o Gon, que fugiu e está falhando no movimento. */
    function openFailingEscape(ws: FakeWS) {
      openWithServerBoard(ws);
      // Painel fechado ao abrir em tela estreita: abre a Fila pela aba do rail.
      act(() => screen.getByRole("button", { name: /Fila/ }).click());
      act(() => ws.emit("action_queued", { actionId: "a1", actorId: "npc1", bars: ["action"] }));
      act(() => ws.emit("turn_opened", { turnId: "t1", actorId: "npc1", actionId: "a1", actionType: "" }));
      act(() =>
        ws.emit("resolution_updated", {
          turnId: "t1",
          isSettled: false,
          targets: [{
            targetId: "c1", avoided: false, defended: false, dodgeTotal: 14, defenseTotal: 0,
            rawDamage: 8, defenseApplied: 0, projectedDamage: 8,
            reaction: { kind: "escape", total: 14, reactionId: "r-esc", margin: 0, difference: 0, stopsAttack: false },
            escape: { escaped: false, movePassed: false, dodgePassed: true, awaitsMaster: true },
          }],
        }),
      );
    }

    it("escolher, tocar no slot vazio e confirmar manda o edit_action com o slot", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openFailingEscape(ws);
      act(() => screen.getByTestId("select-actor-npc1").click());
      expect(mapStub()).toHaveAttribute("data-has-long-press", "true");
      act(() => screen.getByRole("button", { name: "Fila" }).click());

      chooseFall();
      // o ator foi solto e tocar nas peças não faz nada: só o slot vazio responde
      expect(screen.queryByRole("button", { name: /declarar/i })).not.toBeInTheDocument();
      expect(mapStub()).toHaveAttribute("data-has-piece-select", "false");
      expect(mapStub()).toHaveAttribute("data-has-long-press", "false");
      expect(mapStub()).toHaveAttribute("data-has-empty-slot-click", "true");
      expect(screen.getByRole("button", { name: "Arrumar" })).toHaveAttribute("aria-pressed", "false");

      expect(screen.getByText("Toque na casa onde Gon cai.")).toBeInTheDocument();
      act(() => screen.getByTestId("empty-slot").click());
      expect(dialog()).toHaveTextContent("Gon cai na casa marcada.");
      expect(dialog()).not.toHaveTextContent(/coluna/);
      expect(JSON.parse(mapStub().getAttribute("data-intent-preview") ?? "null")).toEqual({
        from: { kind: "square", col: 1, row: 1 },
        to: { kind: "square", col: 9, row: 9 },
        auto: false,
        targets: [],
      });
      expect(ws.sent("edit_action")).toEqual([]);

      await user.click(screen.getByRole("button", { name: "Confirmar" }));
      expect(ws.sent("edit_action")).toEqual([
        { actionId: "r-esc", escapeLanding: { position: [9, 9, 0] } },
      ]);
      expect(dialog()).not.toBeInTheDocument();
      expect(mapStub()).toHaveAttribute("data-has-empty-slot-click", "false");
      expect(mapStub()).toHaveAttribute("data-has-piece-select", "true");
    });

    it("Esc e o × cancelam sem enviar nada", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openFailingEscape(ws);

      chooseFall();
      act(() => screen.getByTestId("empty-slot").click());
      await user.keyboard("{Escape}");
      expect(dialog()).not.toBeInTheDocument();
      expect(mapStub()).toHaveAttribute("data-has-empty-slot-click", "false");

      chooseFall();
      await user.click(screen.getByRole("button", { name: "Cancelar a escolha de onde cai" }));
      expect(mapStub()).toHaveAttribute("data-has-empty-slot-click", "false");
      expect(screen.queryByRole("button", { name: "Cancelar a escolha de onde cai" })).not.toBeInTheDocument();
      expect(ws.sent("edit_action")).toEqual([]);
    });

    // O caminho inverso não existe: o Arrumar ocupa o painel no lugar da Fila, e o botão
    // "Escolher onde cai" mora no card em andamento dela.
    it("entrar no Arrumar sai da escolha, e no Arrumar não há como escolher onde cai", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openFailingEscape(ws);

      chooseFall();
      act(() => screen.getByRole("button", { name: "Arrumar" }).click());
      expect(screen.getByRole("button", { name: "Arrumar" })).toHaveAttribute("aria-pressed", "true");
      expect(screen.queryByRole("button", { name: "Cancelar a escolha de onde cai" })).not.toBeInTheDocument();
      act(() => screen.getByTestId("empty-slot").click());
      expect(dialog()).not.toBeInTheDocument();

      expect(screen.queryByTestId("queue-open")).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Escolher onde cai" })).not.toBeInTheDocument();
    });

    it("o turno fechar no meio da escolha encerra o modo", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openFailingEscape(ws);

      chooseFall();
      act(() => screen.getByTestId("empty-slot").click());
      act(() => ws.emit("turn_closed", { turnId: "t1" }));
      expect(dialog()).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Cancelar a escolha de onde cai" })).not.toBeInTheDocument();
      expect(mapStub()).toHaveAttribute("data-has-empty-slot-click", "false");
    });
  });
  describe("Fase 7: o mestre reage pelo NPC e dá a palavra", () => {
    const mapStub = () => screen.getByTestId("map-stub");
    const cancelPickButton = () => screen.queryByRole("button", { name: "Cancelar a escolha da casa da fuga" });
    const reactionGroup = () => screen.getByRole("group", { name: "Reagir — Capanga" });
    const quick = (label: string) =>
      fireEvent.keyDown(within(reactionGroup()).getByRole("button", { name: `${label} — segure para configurar` }), { key: "Enter" });

    /** O Gon ataca o Capanga (NPC): o mestre reage por ele. */
    function openAttackOnNpc(ws: FakeWS) {
      openWithServerBoard(ws);
      // Painel fechado ao abrir em tela estreita: abre a Fila pela aba do rail.
      act(() => screen.getByRole("button", { name: /Fila/ }).click());
      act(() => ws.emit("action_queued", { actionId: "a1", actorId: "c1", bars: ["action"] }));
      act(() =>
        ws.emit("turn_opened", {
          turnId: "t1", actorId: "c1", actionId: "a1", actionType: "",
          action: { uuid: "a1", actorId: "c1", reactionKind: "", targetId: ["npc1"], attack: {} },
        }),
      );
    }

    it("NPC alvo: a Fila mostra os botões dele, e Esquivar manda o attach_reaction pelo NPC", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openAttackOnNpc(ws);

      quick("Esquivar");
      expect(ws.sent("attach_reaction")).toEqual([
        { actorId: "npc1", reactToId: "a1", reactionKind: "dodge", dodge: {} },
      ]);
      expect(screen.getByText("Enviando a reação…")).toBeInTheDocument();
    });

    it("Escapar arma a escolha da casa: dica, × Cancelar, peças quietas; o toque envia e o modo volta a jogar", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openAttackOnNpc(ws);

      quick("Escapar");
      expect(ws.sent("attach_reaction")).toEqual([]);
      expect(screen.getByText("Toque na casa para onde Capanga escapa.")).toBeInTheDocument();
      expect(cancelPickButton()).toBeInTheDocument();
      expect(mapStub()).toHaveAttribute("data-has-piece-select", "false");
      expect(mapStub()).toHaveAttribute("data-has-long-press", "false");
      expect(mapStub()).toHaveAttribute("data-has-empty-slot-click", "true");
      expect(mapStub()).toHaveAttribute("data-selected-piece-id", "piece-npc1");

      // O botão da fuga fica aceso enquanto se escolhe.
      expect(screen.getAllByRole("button", { name: /^Escapar —/ })[0]).toHaveAttribute("aria-pressed", "true");
      // O toque já envia, sem confirmar: a reação tem de ser rápida.
      act(() => screen.getByTestId("empty-slot").click());
      expect(ws.sent("attach_reaction")).toEqual([
        expect.objectContaining({ actorId: "npc1", reactToId: "a1", reactionKind: "escape", move: expect.objectContaining({ position: [9, 9, 0] }) }),
      ]);
      expect(cancelPickButton()).not.toBeInTheDocument();
      expect(screen.queryByText(/escapa\./)).not.toBeInTheDocument();
      expect(mapStub()).toHaveAttribute("data-has-piece-select", "true");
      // A casa fica marcada, saindo da peça do NPC, até o turno fechar.
      expect(JSON.parse(mapStub().getAttribute("data-ghosts") ?? "[]")).toEqual([{ from: [4, 4, 0], to: [9, 9, 0] }]);
      act(() => ws.emit("turn_closed", { turnId: "t1" }));
      expect(mapStub()).toHaveAttribute("data-ghosts", "[]");
      expect(mapStub()).toHaveAttribute("data-has-empty-slot-click", "false");
    });

    it("Esc e o × cancelam sem enviar; entrar no Arrumar também sai da escolha", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openAttackOnNpc(ws);

      quick("Escapar");
      await user.keyboard("{Escape}");
      expect(cancelPickButton()).not.toBeInTheDocument();
      expect(mapStub()).toHaveAttribute("data-has-piece-select", "true");

      quick("Escapar");
      await user.click(cancelPickButton()!);
      expect(cancelPickButton()).not.toBeInTheDocument();
      expect(mapStub()).toHaveAttribute("data-has-empty-slot-click", "false");

      quick("Escapar");
      act(() => screen.getByRole("button", { name: "Arrumar" }).click());
      expect(screen.getByRole("button", { name: "Arrumar" })).toHaveAttribute("aria-pressed", "true");
      expect(cancelPickButton()).not.toBeInTheDocument();
      act(() => screen.getByTestId("place-slot").click());
      act(() => screen.getByTestId("empty-slot").click());
      expect(ws.sent("attach_reaction")).toEqual([]);
    });

    it("o turno fechar no meio da escolha encerra o modo", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openAttackOnNpc(ws);

      quick("Escapar");
      act(() => ws.emit("turn_closed", { turnId: "t1" }));
      expect(cancelPickButton()).not.toBeInTheDocument();
      expect(mapStub()).toHaveAttribute("data-has-piece-select", "true");
      expect(mapStub()).toHaveAttribute("data-has-empty-slot-click", "false");
    });

    // Sem a peça à vista (aqui o mapa é um stub, sem enquadramento) e com a Fila fora da tela, a dica é o único aviso.
    it("NPC alvo com a Fila fora da tela: a dica no mapa avisa e abre a Fila", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openAttackOnNpc(ws);
      const hint = () => screen.queryByRole("button", { name: "Um NPC seu é alvo — reaja no painel." });

      // A Fila aberta já mostra a seção: sem dica.
      expect(hint()).not.toBeInTheDocument();

      act(() => screen.getByRole("button", { name: "Agir" }).click());
      expect(hint()).toBeInTheDocument();
      expect(screen.queryByText("Toque num NPC para agir por ele.")).not.toBeInTheDocument();
      act(() => hint()!.click());
      expect(reactionGroup()).toBeInTheDocument();
      expect(hint()).not.toBeInTheDocument();

      // Reagiu: não há mais o que avisar.
      act(() => screen.getByRole("button", { name: "Agir" }).click());
      expect(hint()).toBeInTheDocument();
      act(() => hint()!.click());
      quick("Esquivar");
      act(() => screen.getByRole("button", { name: "Agir" }).click());
      expect(hint()).not.toBeInTheDocument();
    });

    // No empilhado o Histórico, a ficha ou a cabeça podem cobrir a peça: a dica não depende dela.
    it.each([
      ["stacked", { width: 390, height: 844 }, true],
      ["side columns", { width: 667, height: 360 }, false],
    ])("with the piece on the canvas and the queue away, %s", async (_, size, shown) => {
      mockScreen(size);
      piecesOnScreen.current = true;
      renderMasterPage();
      const ws = await waitForSocket();
      openAttackOnNpc(ws);
      act(() => screen.getByRole("button", { name: "Agir" }).click());
      expect(!!screen.queryByRole("button", { name: "Um NPC seu é alvo — reaja no painel." })).toBe(shown);
    });

    it("Dar a palavra manda o open_reaction da reação esperando", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openAttackOnNpc(ws);
      act(() =>
        ws.emit("resolution_updated", {
          turnId: "t1", isSettled: false, targets: [],
          pendingReactions: [{ reactionId: "r1", actorId: "npc1", kind: "dodge" }],
        }),
      );

      act(() => within(screen.getByTestId("queue-open")).getByRole("button", { name: "Dar a palavra" }).click());
      expect(ws.sent("open_reaction")).toEqual([{ reactionId: "r1" }]);
    });
  });

  // O mestre vê o tabuleiro pelos olhos da peça selecionada (ator ou inspecionada).
  describe("board through the selected piece", () => {
    const mapStub = () => screen.getByTestId("map-stub");
    const secretWall = {
      id: "sd-1", p1: [0, 0], p2: [1, 0], wallType: "secret_door", material: "wood",
      move: true, sense: "full", direction: "both", open: true, locked: false, revealed: false,
      hp: 5, maxHp: 5, resistance: 1, destroyed: false,
    };
    const plainWall = { ...secretWall, id: "w-2", wallType: "wall", open: false };
    const emitView = (ws: FakeWS, pieceId: string, over: Record<string, unknown> = {}) =>
      act(() =>
        ws.emit("piece_view", {
          pieceId,
          visiblePolygons: [[{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }]],
          wallIds: ["sd-1"],
          pieceIds: [pieceId],
          ...over,
        }),
      );

    it("watches the actor NPC piece when the master picks it", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      act(() => screen.getByTestId("select-actor-npc1").click());
      expect(ws.sent("watch_piece_view")).toEqual([{ pieceId: "piece-npc1" }]);
    });

    it("watches the inspected character piece", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      act(() => screen.getByTestId("select-actor-c1").click());
      expect(mapStub()).toHaveAttribute("data-inspected-piece-id", "piece-c1");
      expect(ws.sent("watch_piece_view")).toEqual([{ pieceId: "piece-c1" }]);
    });

    it("anchors status strips only to the pieces the map draws through the acting piece", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      const prone = [{ id: "s1", kind: "prone", params: {}, appliedAt: "2026-06-01T00:00:00Z" }];
      act(() => {
        ws.emit("status_effects_updated", { characterId: "c1", statusEffects: prone });
        ws.emit("status_effects_updated", { characterId: "npc1", statusEffects: prone });
      });
      act(() => screen.getByTestId("report-viewport").click());
      expect(await screen.findByRole("button", { name: /^Status de Gon/ })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /^Status de Capanga/ })).toBeInTheDocument();

      // O NPC age: a peça de Gon fica fora do que o mapa desenha, e a faixa dele some junto.
      act(() => screen.getByTestId("select-actor-npc1").click());
      emitView(ws, "piece-npc1");
      await waitFor(() => expect(screen.queryByTestId("select-actor-c1")).not.toBeInTheDocument());
      expect(screen.getByRole("button", { name: /^Status de Capanga/ })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /^Status de Gon/ })).not.toBeInTheDocument();
    });

    it("stops watching when the actor is cleared", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      act(() => screen.getByRole("button", { name: "Agir" }).click());
      act(() => screen.getByRole("button", { name: "Capanga" }).click());
      act(() => screen.getByRole("button", { name: "Capanga" }).click());
      expect(ws.sent("watch_piece_view")).toEqual([{ pieceId: "piece-npc1" }, { pieceId: "" }]);
    });

    it("does not watch while arranging", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws, piecesFixture, [secretWall, plainWall]);
      act(() => screen.getByTestId("select-actor-npc1").click());
      emitView(ws, "piece-npc1");
      expect(mapStub()).not.toHaveAttribute("data-fog", "");

      act(() => screen.getByRole("button", { name: "Arrumar" }).click());
      act(() => screen.getByTestId("select-actor-c1").click());
      expect(ws.sent("watch_piece_view")).toEqual([{ pieceId: "piece-npc1" }, { pieceId: "" }]);
      // No Arrumar o tabuleiro é inteiro, sem fog.
      expect(mapStub()).toHaveAttribute("data-fog", "");
      expect(screen.getByTestId("select-actor-c1")).toBeInTheDocument();
      expect(screen.getByTestId("wall-w-2")).toBeInTheDocument();
    });

    it("keeps the actor perspective during a fall/escape pick", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      act(() => screen.getByTestId("select-actor-npc1").click());
      emitView(ws, "piece-npc1");

      // O Gon ataca o Capanga; o mestre arma a casa da fuga pelo NPC.
      act(() => screen.getByRole("button", { name: /Fila/ }).click());
      act(() => ws.emit("action_queued", { actionId: "a1", actorId: "c1", bars: ["action"] }));
      act(() =>
        ws.emit("turn_opened", {
          turnId: "t1", actorId: "c1", actionId: "a1", actionType: "",
          action: { uuid: "a1", actorId: "c1", reactionKind: "", targetId: ["npc1"], attack: {} },
        }),
      );
      fireEvent.keyDown(
        within(screen.getByRole("group", { name: "Reagir — Capanga" }))
          .getByRole("button", { name: "Escapar — segure para configurar" }),
        { key: "Enter" },
      );
      expect(screen.getByText("Toque na casa para onde Capanga escapa.")).toBeInTheDocument();

      expect(ws.sent("watch_piece_view")).toEqual([{ pieceId: "piece-npc1" }]);
      expect(mapStub()).not.toHaveAttribute("data-fog", "");
    });

    it("draws the board through the watched piece", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws, piecesFixture, [secretWall, plainWall]);
      act(() => screen.getByTestId("select-actor-npc1").click());
      emitView(ws, "piece-npc1");

      expect(JSON.parse(mapStub().getAttribute("data-fog") ?? "")).toEqual({
        fogMode: "explored",
        visiblePolygons: [[[0, 0], [10, 0], [10, 10]]],
      });
      expect(screen.getByTestId("select-actor-npc1")).toBeInTheDocument();
      expect(screen.queryByTestId("select-actor-c1")).not.toBeInTheDocument();
      expect(screen.getByTestId("wall-sd-1")).toBeInTheDocument();
      expect(screen.queryByTestId("wall-w-2")).not.toBeInTheDocument();
    });

    it("ignores a piece_view for a different piece", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws, piecesFixture, [secretWall, plainWall]);
      act(() => screen.getByTestId("select-actor-npc1").click());
      emitView(ws, "piece-c1");

      expect(mapStub()).toHaveAttribute("data-fog", "");
      expect(screen.getByTestId("select-actor-c1")).toBeInTheDocument();
      expect(screen.getByTestId("select-actor-npc1")).toBeInTheDocument();
      expect(screen.getByTestId("wall-w-2")).toBeInTheDocument();
    });

    it("shows the full board without fog when nothing is selected", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws, piecesFixture, [secretWall, plainWall]);
      expect(await screen.findByTestId("map-stub")).toHaveAttribute("data-fog", "");
      expect(ws.sent("watch_piece_view")).toEqual([]);
    });

    it("re-sends the watch after a reconnect", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      act(() => screen.getByTestId("select-actor-npc1").click());
      expect(ws.sent("watch_piece_view")).toEqual([{ pieceId: "piece-npc1" }]);

      act(() => ws.onclose?.({ code: 1006 } as CloseEvent));
      const ws2 = await waitForSocket(1);
      openWithServerBoard(ws2);
      await vi.waitFor(() => expect(ws2.sent("watch_piece_view")).toContainEqual({ pieceId: "piece-npc1" }));
    });
  });
  describe("hora inicial e aviso de tempo real", () => {
    const clockState = (over: Record<string, unknown>) => ({
      storyAt: null, running: false, limitAt: null, limitReason: "", seq: 1, ...over,
    });
    const fullState = (ws: FakeWS, clock: unknown) =>
      act(() => ws.emit("match_full_state", { roundMode: "", clock, bars: { seq: 0, prices: null, characters: null, order: null } }));

    it("o diálogo da hora inicial reaparece num novo estado completo ainda sem hora e some com a hora", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      act(() => ws.onopen?.());
      fullState(ws, clockState({ seq: 1 }));
      const dialog = await screen.findByRole("dialog", { name: "Que horas são no início da partida?" });
      expect(within(dialog).queryByRole("button", { name: "Trocar mapa" })).toBeNull();
      await user.keyboard("{Escape}");
      expect(dialog).toBeInTheDocument();
      // Reconexão/recarga: o servidor ainda não tem hora, o diálogo continua.
      fullState(ws, clockState({ seq: 2 }));
      expect(screen.getByRole("dialog")).toBeInTheDocument();
      await user.keyboard("0930");
      await user.click(screen.getByRole("button", { name: "Começar" }));
      expect(ws.sent("set_clock_start")).toContainEqual({ time: "09:30:00" });
      // Enviou, mas só o servidor tira o diálogo.
      expect(screen.getByRole("dialog")).toBeInTheDocument();
      fullState(ws, clockState({ seq: 3, storyAt: "2000-01-01T09:30:00" }));
      expect(screen.queryByRole("dialog")).toBeNull();
    });

    it("duplo clique em Começar: o clock_already_set do 2º envio não aparece no banner", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      act(() => ws.onopen?.());
      fullState(ws, clockState({ seq: 1 }));
      await screen.findByRole("dialog");
      await user.dblClick(screen.getByRole("button", { name: "Começar" }));
      expect(ws.sent("set_clock_start")).toHaveLength(1);
      fullState(ws, clockState({ seq: 2, storyAt: "2000-01-01T00:00:00" }));
      act(() => ws.emit("error", { code: "clock_already_set", message: "", sentType: "set_clock_start" }));
      expect(screen.queryByText("A hora inicial já foi definida.", { exact: false })).toBeNull();
    });

    it("avisa o tempo real ligado a cada 5 min", async () => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date("2026-01-01T10:00:00Z"));
      try {
        renderMasterPage();
        const ws = await waitForSocket();
        act(() => ws.onopen?.());
        fullState(ws, clockState({ seq: 1, storyAt: "2000-01-01T09:00:00", running: true }));
        expect(screen.queryByText(/Tempo real ligado/)).toBeNull();
        vi.setSystemTime(new Date("2026-01-01T10:05:01Z"));
        expect(await screen.findByText("Tempo real ligado há 5 min", {}, { timeout: 3000 })).toBeInTheDocument();
      } finally {
        vi.useRealTimers();
      }
    });

    it("does not re-render the master page while the story clock runs", async () => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date("2026-01-01T10:00:00Z"));
      try {
        renderMasterPage();
        const ws = await waitForSocket();
        openWithServerBoard(ws);
        // setTimeout falso só depois de conectar (a conexão espera um tique real); o tique do
        // relógio nasce no estado que corre, já sob o timer falso.
        vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"], now: Date.now() });
        fullState(ws, clockState({ seq: 1, storyAt: "2000-01-01T09:00:00", running: true }));
        const pill = screen.getByRole("button", { name: "Relógio da história" });
        expect(pill).toHaveTextContent("09:00:00");
        // O contador não é a contagem exata de renderizações da página (o molde do palco também chama
        // o gancho): só vale comparado com `before` — igual quer dizer zero renderizações.
        const before = pageRenders.current;
        // Um segundo por vez: dentro de um só act os 5 tiques viriam numa renderização só.
        for (let i = 0; i < 5; i++) act(() => { vi.advanceTimersByTime(1000); });
        expect(pill).toHaveTextContent("09:00:05");
        expect(pageRenders.current).toBe(before);
      } finally {
        vi.useRealTimers();
      }
    });

    it("does not announce 'ligado há 0 min' when the master pauses after 5 min", async () => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date("2026-01-01T10:00:00Z"));
      try {
        renderMasterPage();
        const ws = await waitForSocket();
        act(() => ws.onopen?.());
        fullState(ws, clockState({ seq: 1, storyAt: "2000-01-01T09:00:00", running: true }));
        vi.setSystemTime(new Date("2026-01-01T10:05:01Z"));
        await screen.findByText("Tempo real ligado há 5 min", {}, { timeout: 3000 });
        fullState(ws, clockState({ seq: 2, storyAt: "2000-01-01T09:05:01", running: false }));
        expect(screen.queryByText("Tempo real ligado há 0 min")).toBeNull();
      } finally {
        vi.useRealTimers();
      }
    });
  });
  // Encerrar partida (spec 2026-11-08 §5, Review Focus 3 e 4).
  describe("end match", () => {
    const fullState = (ws: FakeWS, over: Record<string, unknown> = {}) =>
      act(() =>
        ws.emit("match_full_state", {
          roundMode: "",
          scene: { sceneId: "s1", category: "roleplay", briefInitialDescription: "" },
          clock: { seq: 1, storyAt: "2000-01-01T08:30:00", running: false, limitAt: "2000-01-01T08:00:00", limitReason: "turn" },
          bars: { seq: 0, prices: null, characters: null, order: null },
          ...over,
        }),
      );

    function LocationProbe() {
      const location = useLocation();
      return <div data-testid="location" data-state={JSON.stringify(location.state)}>{location.pathname}</div>;
    }

    function renderWithProbe() {
      return renderWithProviders(
        <>
          <GameMasterPage token="fake-jwt-token" campaignId="campaign-1" matchId="match-1" />
          <LocationProbe />
        </>,
        { route: "/campaigns/campaign-1/matches/match-1/game" },
      );
    }

    it("blocked in a battle scene, with the reason", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      fullState(ws, { scene: { sceneId: "s1", category: "battle", briefInitialDescription: "" } });
      await openPartida();
      const b = screen.getByRole("button", { name: "Encerrar partida" });
      expect(b).toHaveAttribute("aria-disabled", "true");
      expect(b).toHaveAccessibleDescription("Encerre o combate antes (troque de cena).");
    });

    it("confirm → end time → end_match with the exact time and the summary", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      fullState(ws);
      await openPartida();
      await user.click(screen.getByRole("button", { name: "Encerrar partida" }));
      await user.click(screen.getByRole("button", { name: "Continuar" }));
      await user.type(screen.getByLabelText(/Resumo final/), "Fim");
      await user.click(within(screen.getByRole("dialog", { name: "Encerrar partida" })).getByRole("button", { name: "Encerrar partida" }));
      expect(ws.sent("end_match")).toEqual([
        { storyAt: "2000-01-01T08:30:00", briefFinalDescription: "Fim", confirmLongSkip: false },
      ]);

      // A recusa aparece dentro do diálogo, não no banner da mesa.
      act(() => { ws.emit("error", { code: "match_in_battle", message: "Encerre o combate antes de encerrar a partida." }); });
      expect(within(screen.getByRole("dialog", { name: "Encerrar partida" })).getByRole("alert")).toHaveTextContent(
        "Encerre o combate antes de encerrar a partida.",
      );
    });

    it.each([
      ["match_ended", (ws: FakeWS) => ws.emit("match_ended", { matchId: "match-1", storyAt: "2000-01-01T09:00:00", gameEndAt: "2026-11-08T22:14:05Z" })],
      ["close 4002", (ws: FakeWS) => ws.onclose?.({ code: 4002 } as CloseEvent)],
      ["match_already_ended", (ws: FakeWS) => ws.emit("error", { code: "match_already_ended", message: "match already ended" })],
    ])("%s sends the master to the match page", async (_what, end) => {
      renderWithProbe();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      fullState(ws);
      act(() => end(ws));
      const probe = await screen.findByText("/campaigns/campaign-1/matches/match-1");
      expect(probe).toHaveAttribute("data-state", JSON.stringify({ endedByMaster: true }));
    });
  });

  // A ficha (container queries + diagramas animados) fica montada e escondida: abrir e fechar não a
  // re-renderiza; só a troca de personagem, o HP ao vivo e a rebusca do REST.
  describe("sheet isolation", () => {
    const zone = () => screen.getByTestId("match-sheet-zone");
    const settleMotion = () => act(() => new Promise((r) => setTimeout(r, MOTION_OPEN_MS + MOTION_FALLBACK_MS + 50)));
    beforeEach(() => {
      server.use(
        http.get(`${baseUrl}/charactersheets/:id`, ({ params }) =>
          HttpResponse.json({ characterSheet: { ...sheetApiFixture, uuid: params.id } }),
        ),
      );
    });

    async function openSheetOn(id: string) {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      act(() => screen.getByTestId(`select-actor-${id}`).click());
      await user.click(railButton("Ficha"));
      expect(zone()).toHaveAttribute("data-open", "true");
      await waitFor(() => expect(sheetRenders.last?.uuid).toBe(id));
      await settleMotion();
      return ws;
    }

    it("opening and closing the sheet does not re-render the sheet content", async () => {
      await openSheetOn("c1");
      await user.click(railButton("Ficha"));
      expect(zone()).toHaveAttribute("data-open", "false");
      await settleMotion();
      const before = sheetRenders.count;

      await user.click(railButton("Ficha"));
      expect(zone()).toHaveAttribute("data-open", "true");
      await settleMotion();
      await user.click(railButton("Ficha"));
      expect(zone()).toHaveAttribute("data-open", "false");
      await settleMotion();

      expect(sheetRenders.count).toBe(before);
      expect(sheetRenders.last?.uuid).toBe("c1");
    });

    it("switching character re-renders with the new sheet", async () => {
      mockScreen({ width: 1400, height: 900 });
      await openSheetOn("c1");
      // Na tela larga o Histórico já é coluna aberta, ao lado da ficha.
      expect(screen.getByTestId("match-aside")).toHaveAttribute("data-open", "true");
      expect(zone()).toHaveAttribute("data-open", "true");
      await user.click(asideTab("Personagens"));
      await user.click(await screen.findByTestId("character-row-npc1"));
      expect(zone()).toHaveAttribute("data-open", "true");
      await waitFor(() => expect(sheetRenders.last?.uuid).toBe("npc1"));
    });

    it("live HP still reaches the open sheet", async () => {
      const ws = await openSheetOn("c1");
      act(() => ws.emit("character_hp_changed", { characterId: "c1", hp: 7, maxHp: 30, hpChange: -3 }));
      await waitFor(() => expect(sheetRenders.last?.status?.health).toMatchObject({ current: 7, max: 30 }));
      expect(sheetRenders.last?.uuid).toBe("c1");
    });

    it("another character's HP does not re-render the open sheet", async () => {
      const ws = await openSheetOn("c1");
      const before = sheetRenders.count;
      act(() => ws.emit("character_hp_changed", { characterId: "npc1", hp: 3, maxHp: 10, hpChange: -7 }));
      await settleMotion();
      expect(sheetRenders.count).toBe(before);
    });
  });

  // O painel e o Histórico só re-renderizam com os próprios dados: abrir e fechar o Histórico ou a ficha
  // não os toca (eles ficam montados, escondidos, enquanto fechados).
  describe("status entry points (F4)", () => {
    const headerHistory = () => screen.getByRole("button", { name: /(Ver|Ocultar) histórico/ });
    const settleMotion = () => act(() => new Promise((r) => setTimeout(r, MOTION_OPEN_MS + MOTION_FALLBACK_MS + 50)));
    const prone = [{ id: "s1", kind: "prone", params: {}, appliedAt: "2026-06-01T00:00:00Z" }];
    async function openCharacters() {
      await user.click(headerHistory());
      await user.click(asideTab("Personagens"));
      return screen.findByTestId("character-row-c1");
    }

    it("'＋ status' on a card opens the apply screen with that character", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      const row = await openCharacters();
      await user.click(within(row).getByRole("button", { name: "＋ status" }));
      expect(await screen.findByText(/Aplicar status/)).toBeInTheDocument();
      expect(screen.getByTestId("match-aside")).toHaveAttribute("data-open", "false");
      expect(screen.getByText(/em Gon/)).toBeInTheDocument();
    });

    it("releases a held character directly or offers to restore lost actions first", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      const held = { id: "r", kind: "restrained", params: { by: "character", holderId: "c2" },
        appliedAt: "", releaseSuggested: ["prone"] };
      const send = (status: typeof held & { cancelledActionIds?: string[] }) =>
        act(() => ws.emit("status_effects_updated", { characterId: "c1", statusEffects: [status] }));
      send(held);
      await user.click(await screen.findByRole("button", { name: "Soltar Gon" }));
      expect(ws.sent("remove_status_effect")).toEqual([{ statusEffectId: "r" }]);
      send({ ...held, id: "s", cancelledActionIds: ["a"] });
      await user.click(screen.getByRole("button", { name: "Soltar Gon" }));
      expect(ws.sent("remove_status_effect")).toHaveLength(1);
      await user.click(await screen.findByText("Tirar e devolver a ação"));
      expect(ws.sent("remove_status_effect")).toHaveLength(2);
    });

    it("tapping a tag on a card opens the edit screen, which closes when the effect leaves", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      act(() => ws.emit("status_effects_updated", { characterId: "c1", statusEffects: prone }));
      const row = await openCharacters();
      await user.click(within(row).getByRole("button", { name: /Caído/ }));
      expect(await screen.findByRole("button", { name: "Tirar status" })).toBeInTheDocument();
      act(() => ws.emit("status_effects_updated", { characterId: "c1", statusEffects: [] }));
      await waitFor(() => expect(screen.queryByRole("button", { name: "Tirar status" })).not.toBeInTheDocument());
    });

    it("the piece box pencil opens the edit screen and its apply button the apply screen", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      act(() => ws.emit("status_effects_updated", { characterId: "c1", statusEffects: prone }));
      act(() => screen.getByTestId("report-viewport").click());
      await user.click(await screen.findByRole("button", { name: /^Status de Gon/ }));
      await user.click(screen.getByRole("button", { name: "Editar Caído" }));
      expect(await screen.findByRole("button", { name: "Tirar status" })).toBeInTheDocument();
      expect(screen.queryByRole("group", { name: "Status" })).not.toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: "Cancelar" }));
      await waitFor(() => expect(screen.queryByRole("button", { name: "Tirar status" })).not.toBeInTheDocument());

      await user.click(screen.getByRole("button", { name: /^Status de Gon/ }));
      await user.click(screen.getByRole("button", { name: "＋ Aplicar status" }));
      expect(await screen.findByText(/em Gon/)).toBeInTheDocument();
    });

    it("the master's status refusal stays on its screen, off the stage banner; restore_refused shows there", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      act(() => ws.emit("status_effects_updated", { characterId: "c1", statusEffects: prone }));
      const row = await openCharacters();
      await user.click(within(row).getByRole("button", { name: /Caído/ }));
      await user.click(await screen.findByRole("radio", { name: /^Só o mestre/ }));
      await user.click(screen.getByRole("button", { name: "Salvar" }));
      act(() => ws.emit("error", { code: "status_effect_invalid", message: "Recusado." }));
      expect(await screen.findByText("Recusado.")).toBeInTheDocument();
      // O aviso do palco é o que tem "Fechar aviso"; a caixa de recusa da tela também é um alert.
      expect(screen.queryByRole("button", { name: "Fechar aviso" })).not.toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Tirar status" }));
      expect(ws.sent("remove_status_effect")).toHaveLength(1);
      act(() => ws.emit("error", { code: "restore_refused", message: "A ação não voltou: x." }));
      expect(screen.getByRole("button", { name: "Fechar aviso" }).closest('[role="alert"]')).toHaveTextContent("A ação não voltou: x.");
    });

    it("a status refusal that arrives after the screen closed shows on the stage banner", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      act(() => ws.emit("status_effects_updated", { characterId: "c1", statusEffects: prone }));
      const row = await openCharacters();
      await user.click(within(row).getByRole("button", { name: /Caído/ }));
      await user.click(await screen.findByRole("radio", { name: /^Só o mestre/ }));
      await user.click(screen.getByRole("button", { name: "Salvar" }));
      expect(ws.sent("edit_status_effect")).toHaveLength(1);
      await user.click(screen.getByRole("button", { name: "Cancelar" }));
      await waitFor(() => expect(screen.queryByRole("button", { name: "Salvar" })).not.toBeInTheDocument());
      act(() => ws.emit("error", { code: "status_effect_not_found", message: "Esse efeito não está mais no personagem." }));
      expect(screen.getByRole("button", { name: "Fechar aviso" }).closest('[role="alert"]'))
        .toHaveTextContent("Esse efeito não está mais no personagem.");
    });

    describe("Revelar? after removing the Escondido (R20)", () => {
      const hiddenFx = [{ id: "hid-1", kind: "hidden", params: {}, appliedAt: "2026-06-01T00:00:00Z" }];
      const revealTitle = "Revelar o que Gon fez escondido?";
      const watchReveal = () => {
        const posted: string[] = [];
        server.use(
          http.post(`${baseUrl}/matches/:id/status-effects/:effectId/reveal`, ({ params }) => {
            posted.push(params.effectId as string);
            return new HttpResponse(null, { status: 204 });
          }),
        );
        return posted;
      };
      async function removeFirst(effects: unknown[], tag: RegExp) {
        renderMasterPage();
        const ws = await waitForSocket();
        openWithServerBoard(ws);
        act(() => ws.emit("status_effects_updated", { characterId: "c1", statusEffects: effects }));
        const row = await openCharacters();
        await user.click(within(row).getByRole("button", { name: tag }));
        await user.click(await screen.findByRole("button", { name: "Tirar status" }));
        expect(ws.sent("remove_status_effect")).toHaveLength(1);
        return ws;
      }

      it("asks with the name after the Escondido leaves; Agora não closes without posting", async () => {
        const posted = watchReveal();
        const ws = await removeFirst(hiddenFx, /Escondido/);
        expect(screen.queryByRole("dialog", { name: revealTitle })).not.toBeInTheDocument();
        act(() => ws.emit("status_effects_updated", { characterId: "c1", statusEffects: [] }));
        const dialog = await screen.findByRole("dialog", { name: revealTitle });
        expect(screen.queryByRole("button", { name: "Tirar status" })).not.toBeInTheDocument();
        expect(within(dialog).getByText("Todos passam a ver isso no histórico, inclusive quem não estava vendo. Não se desfaz.")).toBeInTheDocument();
        await user.click(within(dialog).getByRole("button", { name: "Agora não" }));
        expect(screen.queryByRole("dialog", { name: revealTitle })).not.toBeInTheDocument();
        expect(posted).toEqual([]);
      });

      it("Revelar posts the id of the removed effect", async () => {
        const posted = watchReveal();
        const ws = await removeFirst(hiddenFx, /Escondido/);
        act(() => ws.emit("status_effects_updated", { characterId: "c1", statusEffects: [] }));
        const dialog = await screen.findByRole("dialog", { name: revealTitle });
        await user.click(within(dialog).getByRole("button", { name: "Revelar" }));
        await waitFor(() => expect(posted).toEqual(["hid-1"]));
        await waitFor(() => expect(screen.queryByRole("dialog", { name: revealTitle })).not.toBeInTheDocument());
      });

      it("removing another status does not ask", async () => {
        const ws = await removeFirst(prone, /Caído/);
        act(() => ws.emit("status_effects_updated", { characterId: "c1", statusEffects: [] }));
        await waitFor(() => expect(screen.queryByRole("button", { name: "Tirar status" })).not.toBeInTheDocument());
        expect(screen.queryByRole("dialog", { name: revealTitle })).not.toBeInTheDocument();
      });

      it("a refused removal does not ask", async () => {
        const ws = await removeFirst(hiddenFx, /Escondido/);
        act(() => ws.emit("error", { code: "status_effect_not_found", message: "Recusado." }));
        expect(await screen.findByText("Recusado.")).toBeInTheDocument();
        expect(screen.queryByRole("dialog", { name: revealTitle })).not.toBeInTheDocument();
      });

      it("a Escondido that leaves without a removal from this screen does not ask", async () => {
        renderMasterPage();
        const ws = await waitForSocket();
        openWithServerBoard(ws);
        act(() => ws.emit("status_effects_updated", { characterId: "c1", statusEffects: hiddenFx }));
        const row = await openCharacters();
        await user.click(within(row).getByRole("button", { name: /Escondido/ }));
        await screen.findByRole("button", { name: "Tirar status" });
        act(() => ws.emit("status_effects_updated", { characterId: "c1", statusEffects: [] }));
        await waitFor(() => expect(screen.queryByRole("button", { name: "Tirar status" })).not.toBeInTheDocument());
        expect(screen.queryByRole("dialog", { name: revealTitle })).not.toBeInTheDocument();
      });
    });

    it("an earlier status refusal stays on the banner while another status screen is open", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      act(() => ws.emit("status_effects_updated", { characterId: "c1", statusEffects: prone }));
      const row = await openCharacters();
      await user.click(within(row).getByRole("button", { name: /Caído/ }));
      await user.click(await screen.findByRole("radio", { name: /^Só o mestre/ }));
      await user.click(screen.getByRole("button", { name: "Salvar" }));
      expect(ws.sent("edit_status_effect")).toHaveLength(1);
      await user.click(screen.getByRole("button", { name: "Cancelar" }));
      await waitFor(() => expect(screen.queryByRole("button", { name: "Salvar" })).not.toBeInTheDocument());
      act(() => ws.emit("error", { code: "status_effect_not_found", message: "Esse efeito não está mais no personagem." }));
      const banner = () => screen.getByRole("button", { name: "Fechar aviso" }).closest('[role="alert"]');
      expect(banner()).toHaveTextContent("Esse efeito não está mais no personagem.");

      await user.click(within(await openCharacters()).getByRole("button", { name: /Caído/ }));
      expect(await screen.findByRole("button", { name: "Salvar" })).toBeInTheDocument();
      expect(banner()).toHaveTextContent("Esse efeito não está mais no personagem.");
      await user.click(screen.getByRole("button", { name: "Cancelar" }));
      await waitFor(() => expect(screen.queryByRole("button", { name: "Salvar" })).not.toBeInTheDocument());
      expect(banner()).toHaveTextContent("Esse efeito não está mais no personagem.");
    });

    it("a refusal already shown on the screen does not reappear on the banner when the screen closes", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      act(() => ws.emit("status_effects_updated", { characterId: "c1", statusEffects: prone }));
      const row = await openCharacters();
      await user.click(within(row).getByRole("button", { name: /Caído/ }));
      await user.click(await screen.findByRole("radio", { name: /^Só o mestre/ }));
      await user.click(screen.getByRole("button", { name: "Salvar" }));
      act(() => ws.emit("error", { code: "status_effect_invalid", message: "Recusado." }));
      expect(await screen.findByText("Recusado.")).toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: "Cancelar" }));
      await waitFor(() => expect(screen.queryByRole("button", { name: "Salvar" })).not.toBeInTheDocument());
      expect(screen.queryByRole("button", { name: "Fechar aviso" })).not.toBeInTheDocument();
    });

    it("opening and closing the status screen re-renders neither the act panel, the map nor the list", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      act(() => screen.getByTestId("select-actor-npc1").click());
      const row = await openCharacters();
      await settleMotion();
      const frame = contentRenders.frame;
      const map = mapRenders.current;
      const characters = contentRenders.characters;
      await user.click(within(row).getByRole("button", { name: "＋ status" }));
      await screen.findByText(/em Gon/);
      // A lista é um bottom sheet sem X (jsdom = celular em pé): fecha tocando no véu, ao fim da descida.
      const sheet = screen.getByRole("dialog", { name: "Aplicar status" });
      expect(sheet).toBeInTheDocument();
      await user.click(screen.getByTestId("status-sheet-scrim"));
      await waitFor(() => expect(screen.queryByText(/em Gon/)).not.toBeInTheDocument());
      await settleMotion();
      expect(contentRenders.frame).toBe(frame);
      expect(mapRenders.current).toBe(map);
      expect(contentRenders.characters).toBe(characters);
    });
  });

  describe("the table sheet and a status sheet: the last one opened is in front", () => {
    const prone = [{ id: "s1", kind: "prone", params: {}, appliedAt: "2026-06-01T00:00:00Z" }];
    const zone = () => screen.getByTestId("match-sheet-zone");
    const statusSheet = () => screen.getByRole("dialog", { name: "Editar status" });
    const statusScrim = () => screen.getByTestId("status-sheet-scrim");
    beforeEach(() => {
      server.use(
        http.get(`${baseUrl}/charactersheets/:id`, ({ params }) =>
          HttpResponse.json({ characterSheet: { uuid: params.id } }),
        ),
      );
    });
    async function openEditFromPieceBox() {
      act(() => screen.getByTestId("report-viewport").click());
      await user.click(await screen.findByRole("button", { name: /^Status de Gon/ }));
      await user.click(screen.getByRole("button", { name: "Editar Caído" }));
      await screen.findByRole("button", { name: "Tirar status" });
    }

    it("opening the sheet over a status sheet puts the sheet in front; closing it brings the status back", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      act(() => ws.emit("status_effects_updated", { characterId: "c1", statusEffects: prone }));
      act(() => screen.getByTestId("select-actor-c1").click());
      await openEditFromPieceBox();
      expect(statusSheet()).toHaveStyle({ zIndex: String(SHEET_Z_INDEX) });
      expect(statusSheet()).not.toHaveAttribute("inert");

      await user.click(railButton("Ficha"));
      expect(zone()).toHaveAttribute("data-open", "true");
      // A status segue aberta, atrás da ficha e do véu dela; o véu da status não pega o toque.
      expect(statusSheet()).toHaveStyle({ zIndex: String(SHEET_BEHIND_Z_INDEX) });
      expect(statusScrim()).toHaveStyle({ zIndex: String(SHEET_BEHIND_Z_INDEX), pointerEvents: "none" });
      expect(SHEET_BEHIND_Z_INDEX).toBeLessThan(SHEET_SCRIM_Z_INDEX);
      // Atrás: fora do Tab, do leitor de tela e do toque nas bordas que aparecem além da ficha.
      expect(statusSheet()).toHaveAttribute("inert");

      // Tocar fora fecha a ficha (o véu dela), não a status.
      await user.click(screen.getByTestId("sheet-scrim"));
      expect(railButton("Ficha")).toHaveAttribute("aria-pressed", "false");
      expect(statusSheet()).toHaveStyle({ zIndex: String(SHEET_Z_INDEX) });
      expect(statusScrim()).not.toHaveStyle({ pointerEvents: "none" });
      expect(statusSheet()).not.toHaveAttribute("inert");
    });

    it("opening a status sheet with the sheet already open keeps the status in front", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      act(() => ws.emit("status_effects_updated", { characterId: "c1", statusEffects: prone }));
      act(() => screen.getByTestId("select-actor-c1").click());
      await user.click(railButton("Ficha"));
      expect(zone()).toHaveAttribute("data-open", "true");
      await openEditFromPieceBox();
      expect(zone()).toHaveAttribute("data-open", "true");
      expect(statusSheet()).toHaveStyle({ zIndex: String(SHEET_Z_INDEX) });
      expect(statusSheet()).not.toHaveAttribute("inert");
      // A ficha e a folha de status estão no mesmo z-index (54): a folha só fica na frente por vir depois no DOM.
      expect(zone().compareDocumentPosition(statusSheet()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });
  });

  describe("panel and aside isolation", () => {
    const zone = () => screen.getByTestId("match-sheet-zone");
    const headerHistory = () => screen.getByRole("button", { name: /(Ver|Ocultar) histórico/ });
    const settleMotion = () => act(() => new Promise((r) => setTimeout(r, MOTION_OPEN_MS + MOTION_FALLBACK_MS + 50)));
    async function toggleHistory() {
      await user.click(headerHistory());
      await settleMotion();
      await user.click(headerHistory());
      await settleMotion();
    }

    it.each([
      ["the queue", "queue", () => {}],
      ["the act panel with an NPC acting", "frame", () => act(() => screen.getByTestId("select-actor-npc1").click())],
    ] as const)("toggling the Histórico does not re-render the panel content (%s)", async (_what, counter, enter) => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      enter();
      await settleMotion();
      expect(contentRenders[counter]).toBeGreaterThan(0);
      const before = contentRenders[counter];
      await toggleHistory();
      expect(contentRenders[counter]).toBe(before);
    });

    it("a status change of another character re-renders neither the act panel nor the map", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      act(() => screen.getByTestId("select-actor-npc1").click());
      await settleMotion();
      const frame = contentRenders.frame;
      const map = mapRenders.current;
      act(() =>
        ws.emit("status_effects_updated", {
          characterId: "c1",
          statusEffects: [{ id: "s1", kind: "prone", params: {}, appliedAt: "2026-06-01T00:00:00Z" }],
        }),
      );
      await settleMotion();
      expect(contentRenders.frame).toBe(frame);
      expect(mapRenders.current).toBe(map);
    });

    it("a status change of a character with nothing in the queue does not re-render the queue", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      await settleMotion();
      const queue = contentRenders.queue;
      act(() =>
        ws.emit("status_effects_updated", {
          characterId: "c1",
          statusEffects: [{ id: "s1", kind: "prone", params: {}, appliedAt: "2026-06-01T00:00:00Z" }],
        }),
      );
      await settleMotion();
      expect(contentRenders.queue).toBe(queue);
    });

    it("toggling the Histórico does not re-render its own content", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      await settleMotion();
      const history = contentRenders.history;
      await toggleHistory();
      expect(contentRenders.history).toBe(history);

      await user.click(headerHistory());
      await user.click(asideTab("Personagens"));
      await screen.findByTestId("character-row-c1");
      await settleMotion();
      const characters = contentRenders.characters;
      await user.click(headerHistory());
      await settleMotion();
      await user.click(headerHistory());
      await settleMotion();
      expect(contentRenders.characters).toBe(characters);
    });

    it("opening the sheet does not re-render the Histórico nor the Personagens list", async () => {
      mockScreen({ width: 1400, height: 900 });
      server.use(
        http.get(`${baseUrl}/charactersheets/:id`, ({ params }) =>
          HttpResponse.json({ characterSheet: { ...sheetApiFixture, uuid: params.id } }),
        ),
      );
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      act(() => screen.getByTestId("select-actor-c1").click());
      await settleMotion();
      const history = contentRenders.history;
      await user.click(railButton("Ficha"));
      expect(zone()).toHaveAttribute("data-open", "true");
      await settleMotion();
      await user.click(railButton("Ficha"));
      expect(zone()).toHaveAttribute("data-open", "false");
      await settleMotion();
      expect(contentRenders.history).toBe(history);

      await user.click(asideTab("Personagens"));
      const row = await screen.findByTestId("character-row-npc1");
      await settleMotion();
      const characters = contentRenders.characters;
      await user.click(row);
      expect(zone()).toHaveAttribute("data-open", "true");
      await settleMotion();
      expect(contentRenders.characters).toBe(characters);
    });
  });

  // O mapa (Pixi) é `memo`: só re-renderiza quando o tabuleiro muda, não a cada mudança da página.
  describe("map isolation", () => {
    const zone = () => screen.getByTestId("match-sheet-zone");
    const headerHistory = () => screen.getByRole("button", { name: /(Ver|Ocultar) histórico/ });
    // Todas as fases do abrir/fechar (o fallback dos timers de movimento incluído).
    const settleMotion = () => act(() => new Promise((r) => setTimeout(r, MOTION_OPEN_MS + MOTION_FALLBACK_MS + 50)));

    it("does not re-render the map when the sheet opens or the Histórico toggles", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      // Toca num personagem de jogador: o mestre o inspeciona, e ele vira o da ficha.
      act(() => screen.getByTestId("select-actor-c1").click());
      await settleMotion();
      const before = mapRenders.current;

      await user.click(railButton("Ficha"));
      expect(zone()).toHaveAttribute("data-open", "true");
      expect(await within(zone()).findByTestId("match-sheet")).toBeInTheDocument();
      await settleMotion();
      await user.click(railButton("Ficha"));
      expect(zone()).toHaveAttribute("data-open", "false");
      await settleMotion();

      await user.click(headerHistory());
      expect(screen.getByTestId("match-aside")).toHaveAttribute("data-open", "true");
      await settleMotion();
      await user.click(headerHistory());
      expect(screen.getByTestId("match-aside")).toHaveAttribute("data-open", "false");
      await settleMotion();

      expect(mapRenders.current).toBe(before);
    });

    it("does not re-render the map when the sheet opens and closes with an NPC acting", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      act(() => screen.getByTestId("select-actor-npc1").click());
      await settleMotion();
      const before = mapRenders.current;

      await user.click(railButton("Ficha"));
      expect(zone()).toHaveAttribute("data-open", "true");
      expect(await within(zone()).findByTestId("match-sheet")).toBeInTheDocument();
      await settleMotion();
      await user.click(railButton("Ficha"));
      expect(zone()).toHaveAttribute("data-open", "false");
      await settleMotion();

      expect(mapRenders.current).toBe(before);
    });

    it.each([
      ["with an NPC acting", () => act(() => screen.getByTestId("select-actor-npc1").click())],
      ["while arranging", () => act(() => screen.getByRole("button", { name: "Arrumar" }).click())],
    ])("does not re-render the map when the Histórico toggles %s", async (_what, enter) => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      enter();
      await settleMotion();
      const before = mapRenders.current;
      await user.click(headerHistory());
      expect(screen.getByTestId("match-aside")).toHaveAttribute("data-open", "true");
      await settleMotion();
      await user.click(headerHistory());
      await settleMotion();
      expect(mapRenders.current).toBe(before);
    });

    it("still re-renders the map when the board changes", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      await settleMotion();
      const before = mapRenders.current;
      act(() =>
        ws.emit("piece_moved", {
          pieceId: "piece-c1", slot: { kind: "square", col: 7, row: 7 }, characterId: "c1", visible: true, z: 0,
        }),
      );
      await waitFor(() => expect(mapRenders.current).toBeGreaterThan(before));
    });

    it("re-renders the map when the master picks an actor (the ring follows the selection)", async () => {
      renderMasterPage();
      const ws = await waitForSocket();
      openWithServerBoard(ws);
      await settleMotion();
      act(() => screen.getByTestId("select-actor-npc1").click());
      expect(screen.getByTestId("map-stub")).toHaveAttribute("data-selected-piece-id", "piece-npc1");
      expect(screen.getByTestId("map-stub")).toHaveAttribute("data-has-long-press", "true");
    });
  });
});

it("switches once from Partida and keeps a failed request inside the picker", async () => {
  server.use(http.get(`${baseUrl}/campaigns/c/maps`, () => HttpResponse.json({
    maps: [{ ...mapApiFixture, id: "b", name: "Ponte" }],
  })));
  renderWithProviders(<GameMasterPage token="fake-jwt-token" matchId="match-1" campaignId="c" />);
  const ws = await waitForSocket();
  openWithServerBoard(ws);
  fireEvent.click(railButton("Partida"));
  fireEvent.click(screen.getByRole("button", {name: "Trocar mapa"}));
  const dialog = screen.getByRole("dialog", {name: "Trocar mapa"});
  fireEvent.click(await within(dialog).findByRole("button", {name: /Ponte/}));
  fireEvent.click(within(dialog).getByRole("button", {name: "Trocar mapa"}));
  expect(ws.sent("change_map")).toEqual([{mapUuid:"b",expectedRevision:0}]);
  act(() => ws.emit("error",{sentType:"change_map",code:"invalid_map",message:"Mapa indisponível."}));
  expect(screen.getAllByText("Mapa indisponível.")).toHaveLength(1);
  fireEvent.click(within(dialog).getByRole("button", {name: "Trocar mapa"}));
  act(() => ws.emit("map_full_state",{mapUuid:"b",mapRevision:1,grid:mapApiFixture.grid,pieces:[],bg:null}));
  expect(dialog).not.toBeInTheDocument();
  expect(ws.sent("change_map")).toHaveLength(2);
  expect(screen.getByRole("button", { name: "Arrumar" })).toHaveAttribute("aria-pressed", "true");
  expect(asideTab("Personagens")).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(screen.getByRole("button", { name: "Arrumar" }));
  act(() => ws.emit("map_full_state", { mapUuid: "b", mapRevision: 1, grid: mapApiFixture.grid, pieces: [], bg: null }));
  expect(screen.getByRole("button", { name: "Arrumar" })).toHaveAttribute("aria-pressed", "false");
});

it("opens Personagens on a docked sidebar when arranging an occupied board, including a revisit", async () => {
  mockScreen({ width: 1400, height: 900 });
  renderMasterPage();
  const ws = await waitForSocket();
  const board = (revision: number) => act(() => ws.emit("map_full_state", {
    mapUuid: "a", mapRevision: revision, grid: mapApiFixture.grid, bg: null,
    pieces: [{ pieceId: "piece-c1", characterId: "c1", slot: { kind: "square", col: 1, row: 1 }, visible: true }],
  }));
  act(() => ws.onopen?.());
  board(3);
  const arrange = screen.getByRole("button", { name: "Arrumar" });
  expect(arrange).toHaveAttribute("aria-pressed", "false");
  fireEvent.click(arrange);
  expect(asideTab("Personagens")).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(arrange);
  fireEvent.click(asideTab("Histórico"));
  board(5);
  expect(arrange).toHaveAttribute("aria-pressed", "true");
  expect(asideTab("Personagens")).toHaveAttribute("aria-pressed", "true");
});

describe("master clock account", () => {
  const clock = { storyAt: "2000-01-01T08:30:00", seq: 1, running: false, limitAt: null, limitReason: "" };
  const preview = {
    from: clock.storyAt, to: "2000-01-01T08:31:00", previewId: "preview",
    characters: [
      { characterId: "c1", hpLost: 5, hp: 20, maxHp: 25, dies: false, endingEffects: [{ id: "a", kind: "stunned" }] },
      { characterId: "npc1", hpLost: 0, hp: 48, maxHp: 48, dies: true, endingEffects: [] },
    ],
  };
  const open = async () => {
    renderWithProviders(<GameMasterPage token="fake-jwt-token" matchId="match-1" campaignId="c" />);
    const ws = await waitForSocket();
    openWithServerBoard(ws);
    act(() => ws.emit("match_full_state", { roundMode: "Free", clock, bars: { seq: 0 } }));
    return ws;
  };
  const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

  it("keeps the warning in the panel after dismissal and restores it on reconnect", async () => {
    const ws = await open();
    const warning = { characterIds: ["npc1", "c1"], at: "2000-01-01T08:30:01" };
    const sentence = "O tempo real parou 1 segundo antes de Capanga e Gon morrerem.";
    act(() => ws.emit("clock_changed", { clock, change: { kind: "pause", reason: "dying" } }));
    expect(screen.queryByText(/O tempo real pausou/)).toBeNull();
    act(() => ws.emit("dying_warning", warning));
    const close = await screen.findByRole("button", { name: "Fechar aviso" });
    await waitFor(() => expect(close.closest('[role="status"]')).toHaveTextContent(sentence));
    click("Relógio da história");
    expect(close).not.toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: "Controles do relógio" })).toHaveTextContent(sentence);
    click("Relógio da história");
    click("Fechar aviso");
    click("Relógio da história");
    expect(screen.getByRole("dialog", { name: "Controles do relógio" })).toHaveTextContent(sentence);
    click("Relógio da história");
    expect(screen.queryByRole("button", { name: "Fechar aviso" })).toBeNull();
    act(() => ws.emit("match_full_state", { roundMode: "Free", clock, bars: { seq: 1 }, dyingWarning: warning }));
    expect(screen.getByRole("button", { name: "Fechar aviso" })).toBeInTheDocument();
  });

  it("preserves the exact time on cancellation and shows the refund without naming a second option", async () => {
    const ws = await open();
    click("Relógio da história");
    click("Editar hora (08:30:00)");
    fireEvent.keyDown(screen.getByLabelText("Minutos"), { key: "ArrowDown" });
    click("Aplicar");
    act(() => ws.emit("clock_rewind_question", {
      from: clock.storyAt, to: "2000-01-01T08:29:00",
      characters: [{ characterId: "npc1", hpRefund: 60, hp: 48, maxHp: 48, revives: true }],
    }));
    const account = screen.getByRole("dialog", { name: "Voltar 1 min?" });
    expect(account).toHaveTextContent("Volta a viver");
    expect(account).toHaveTextContent("+60 de Vida");
    expect(account).toHaveTextContent("Os status que já saíram e as ações canceladas não voltam.");
    expect(within(account).getAllByRole("button")).toHaveLength(2);
    await user.click(within(account).getByRole("button", { name: "Cancelar" }));
    expect(screen.getByLabelText("Minutos")).toHaveValue("29");
    click("Aplicar");
    expect(ws.sent("set_clock")).toEqual([{ storyAt: "2000-01-01T08:29:00" }, { storyAt: "2000-01-01T08:29:00" }]);
  });

  it("resumes the scene form on cancel and confirms only the original scene", async () => {
    const ws = await open();
    await openPartida();
    click("Nova cena");
    fireEvent.change(screen.getByLabelText("Descrição inicial"), { target: { value: "Arena" } });
    click("Trocar de cena");
    act(() => ws.emit("clock_jump_preview", preview));
    const account = screen.getByRole("dialog", { name: "Trocar de cena e avançar 1 min?" });
    expect(account).toHaveTextContent(/Morre de frio.*−5 de Vida.*fica com 20 de 25.*Atordoado/);
    expect(account).not.toHaveTextContent("48 de 48");
    fireEvent.click(within(account).getByRole("button", { name: "Cancelar" }));
    expect(screen.getByLabelText("Descrição inicial")).toHaveValue("Arena");
    expect(ws.sent("change_scene")).toHaveLength(1);
    click("Trocar de cena");
    act(() => ws.emit("clock_jump_preview", preview));
    const second = screen.getByRole("dialog", { name: "Trocar de cena e avançar 1 min?" });
    fireEvent.click(within(second).getByRole("button", { name: "Trocar de cena" }));
    expect(ws.sent("change_scene")[2]).toEqual({ category: "battle", briefInitialDescription: "Arena", confirmPreview: "preview" });
  });

  it("keeps the map editable after escape and replaces a stale account without a banner", async () => {
    server.use(http.get(`${baseUrl}/campaigns/c/maps`, () => HttpResponse.json({
      maps: [{ ...mapApiFixture, id: "b", name: "Ponte" }],
    })));
    const ws = await open();
    await openPartida();
    click("Trocar mapa");
    const map = screen.getByRole("dialog", { name: "Trocar mapa" });
    fireEvent.click(await within(map).findByRole("button", { name: /Ponte/ }));
    fireEvent.click(within(map).getByRole("button", { name: /Cena e Relógio/ }));
    click("+1 min");
    const submit = within(map).getByRole("button", { name: "Trocar mapa" });
    fireEvent.click(submit);
    act(() => ws.emit("clock_jump_preview", preview));
    const account = () => screen.getByRole("dialog", { name: "Trocar de mapa e avançar 1 min?" });
    expect(account()).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(submit).toBeEnabled();
    expect(within(map).getByLabelText("Minutos")).toHaveValue("31");
    fireEvent.click(submit);
    act(() => ws.emit("clock_jump_preview", preview));
    fireEvent.click(within(account()).getByRole("button", { name: "Trocar de mapa" }));
    act(() => ws.emit("error", { sentType: "change_map", code: "invalid_payload", message: "Prévia velha." }));
    expect(screen.queryByText("Prévia velha.")).toBeNull();
    const original = { mapUuid: "b", expectedRevision: 0, storyAt: preview.to };
    expect(ws.sent("change_map")).toEqual([original, original, { ...original, confirmPreview: "preview" }, original]);
    act(() => ws.emit("clock_jump_preview", { ...preview, previewId: "new" }));
    expect(account()).toHaveTextContent("Algo mudou na mesa. Esta é a conta nova.");
  });
});
