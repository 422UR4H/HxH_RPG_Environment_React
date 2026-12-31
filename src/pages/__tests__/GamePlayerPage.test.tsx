// src/pages/__tests__/GamePlayerPage.test.tsx
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { http, HttpResponse } from "msw";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { server } from "../../test/server";
import { renderWithProviders } from "../../test/render";
import { matchApiFixture } from "../../test/fixtures/match";
import { mapApiFixture } from "../../test/fixtures/map";
import { sheetApiFixture } from "../../test/fixtures/sheet";
import GamePlayerPage from "../GamePlayerPage";
import { useLocation } from "react-router-dom";
import { installFakeWebSocket, waitForSocket } from "../../test/fakeWebSocket";
import { mockScreen } from "../../test/mockScreen";
import { mockReducedMotion } from "../../test/reducedMotion";
import { colors } from "../../styles/tokens";
import type { FakeWS } from "../../test/fakeWebSocket";
import { headOverhang } from "../../components/templates/matchHeadGeometry";
import { SEND_GUARD_MS } from "../../features/match/combat/useSendGuard";
import { freezeClock } from "../../test/frozenClock";
import { MOTION_FALLBACK_MS, MOTION_OPEN_MS } from "../../styles/motion";

const baseUrl = "http://localhost:5000";
const user = userEvent.setup();

// O primeiro teste da página (3 s sozinho) passou de 12 s com a suíte inteira disputando CPU.
vi.setConfig({ testTimeout: 20_000 });

// O canvas mede 0 no jsdom: se os botões de reação estão à vista, dizem os testes.
const { piecesOnScreen } = vi.hoisted(() => ({ piecesOnScreen: { current: false } }));
vi.mock("../../features/match/combat/usePiecesOnScreen", () => ({ default: () => piecesOnScreen.current }));

// O jsdom mede tudo 0 e o cartão nunca "desce": este gancho o mantém à vista depois de fechado, como na descida real.
const { cardDescending } = vi.hoisted(() => ({ cardDescending: { current: false } }));
vi.mock("../../components/templates/useCardSheet", async (importOriginal) => {
  const original = await importOriginal<typeof import("../../components/templates/useCardSheet")>();
  return {
    ...original,
    useCardSheet: (args: Parameters<typeof original.useCardSheet>[0]) => {
      const result = original.useCardSheet(args);
      return !args.holdsCoast && cardDescending.current ? { shown: true } : result;
    },
  };
});

// Pixi não é coberto por teste (src/test/setup.ts mocka @pixi/react); o único jeito de
// disparar cliques de peça/slot em vitest é substituir o componente inteiro por um stub
// (R13) que expõe um botão por peça e um botão de slot vazio.
// O viewer real é `memo`: o stub também, e conta as próprias renderizações — props instáveis
// (objeto ou função nova a cada render da página) aparecem como renderização a mais.
const { mapRenders } = vi.hoisted(() => ({ mapRenders: { current: 0 } }));
vi.mock("../../features/tactical-map/TacticalMapViewer", async () => {
  const { memo } = await import("react");
  return {
  default: memo(function MapStub(props: {
    map: {
      pieces: Array<{ id: string; characterId: string; coord?: { slot?: { col?: number; row?: number } } }>;
      walls: Array<{ id: string }>;
    };
    draggablePieceIds?: Set<string>;
    onPieceSelect?: (pieceId: string) => void;
    onPieceLongPress?: (pieceId: string) => void;
    onWallClick?: (wall: { id: string }) => void;
    onWallLongPress?: (wall: { id: string }) => void;
    onEmptySlotClick?: (slot: { kind: "square"; col: number; row: number }, x: number, y: number) => void;
    targetPieceIds?: Set<string>;
    intentPreview?: unknown;
    intentGhosts?: unknown[];
    fitInsetBottom?: number;
    onViewportTransform?: (t: { x: number; y: number; scale: number }) => void;
  }) {
    mapRenders.current += 1;
    return (
    <div
      data-testid="map-stub"
      // Final review, Important 1: draggablePieceIds must reach PiecesLayer as an empty
      // Set (not undefined) — undefined reads there as "every piece is draggable".
      data-draggable-piece-ids={props.draggablePieceIds ? JSON.stringify([...props.draggablePieceIds]) : "undefined"}
      // Fase 7: durante a escolha da casa da fuga, o compositor some do mapa (anéis, intenção)
      // e o toque na peça não marca alvo — como no mestre.
      data-target-piece-ids={props.targetPieceIds ? JSON.stringify([...props.targetPieceIds]) : ""}
      data-intent-preview={props.intentPreview ? JSON.stringify(props.intentPreview) : ""}
      data-ghosts={JSON.stringify(props.intentGhosts ?? [])}
      data-has-piece-select={String(!!props.onPieceSelect)}
      data-has-long-press={String(!!props.onPieceLongPress)}
      data-fit-inset-bottom={String(props.fitInsetBottom)}
    >
      {/* O canvas do Pixi: o toque fora da grade o usa com o enquadramento reportado. */}
      <canvas data-testid="map-canvas" />
      <button data-testid="report-viewport" onClick={() => props.onViewportTransform?.({ x: 0, y: 0, scale: 1 })}>
        report-viewport
      </button>
      {props.map.pieces.map((piece) => (
        <button
          key={piece.id}
          data-testid={`select-actor-${piece.characterId}`}
          // F3: exposes the slot so a test can prove piece_moved actually reaches the
          // rendered board, not just the reducer/hook state.
          data-slot={JSON.stringify(piece.coord?.slot ?? null)}
          onClick={() => props.onPieceSelect?.(piece.id)}
          onContextMenu={() => props.onPieceLongPress?.(piece.id)}
        >
          {piece.id}
        </button>
      ))}
      {(props.map.walls ?? []).map((wall) => (
        <button
          key={wall.id}
          data-testid={`wall-${wall.id}`}
          onClick={() => props.onWallClick?.(wall)}
          // Segurar = clique direito, como no WallsLayer.
          onContextMenu={() => props.onWallLongPress?.(wall)}
        >
          {wall.id}
        </button>
      ))}
      <button data-testid="empty-slot" onClick={() => props.onEmptySlotClick?.({ kind: "square", col: 9, row: 9 }, 0, 0)}>
        empty-slot
      </button>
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
const { contentRenders } = vi.hoisted(() => ({ contentRenders: { frame: 0, history: 0 } }));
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

// jsdom's ResizeObserver mock always reports zero size (src/test/setup.ts), which would
// keep GamePlayerPage's `width > 0 && height > 0` gate closed forever. The gate itself is a
// real, production guard (never mount Pixi at 0×0) — the fix is to give the test a
// non-zero measurement, not to remove the guard.
// A medida também conta as renderizações da página (o primeiro gancho dela e do molde do palco).
const { pageRenders } = vi.hoisted(() => ({ pageRenders: { current: 0 } }));
vi.mock("../../hooks/useResizeObserver", () => ({
  useResizeObserver: () => {
    pageRenders.current += 1;
    return { width: 800, height: 600 };
  },
}));

// Same fake socket as useMatchCombat.test.ts/useMatchWs.test.ts — the hook gates sends on
// `ws.readyState === WebSocket.OPEN`.

const participantsFixture = [
  {
    uuid: "participant-1",
    joinedAt: "2026-06-01T00:00:00Z",
    characterSheet: {
      uuid: "c1",
      playerUuid: "user-1",
      masterUuid: "master-1",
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
      uuid: "c2",
      playerUuid: "user-2",
      masterUuid: "master-1",
      campaignUuid: "campaign-1",
      nickName: "Killua",
      createdAt: "2026-06-01T00:00:00Z",
      updatedAt: "2026-06-01T00:00:00Z",
      private: null,
    },
  },
];

const DRAFT_KEY = "match-draft:v3:match-1:c1";
const storedDraft = () => {
  const raw = localStorage.getItem(DRAFT_KEY);
  return raw ? JSON.parse(raw) : null;
};

const lastSent = (ws: { send: { mock: { calls: unknown[][] } } }) =>
  ws.send.mock.calls[ws.send.mock.calls.length - 1]?.[0];

// Tamanhos de tela: o jsdom é um celular em pé; os outros são simulados por matchMedia
// (`mockScreen`, com a orientação tirada das medidas).
const originalMatchMedia = window.matchMedia;

/** Um item da navegação, não o botão de mesmo nome da aba do Histórico. */
function railButton(name: string | RegExp) {
  const found = screen.getAllByRole("button", { name }).find((b) => !b.closest('[data-testid="match-aside"]'));
  if (!found) throw new Error(`rail button ${String(name)} not found`);
  return found;
}

// O botão redondo nasce no lugar do item "Ação" e ignora o toque nos primeiros instantes
// (useSendGuard, que lê performance.now). Nos testes esse relógio só anda quando eles mandam.
let clock: ReturnType<typeof freezeClock>;
const passSendGuard = () => clock.advance(SEND_GUARD_MS);

const sendButton = () => screen.getByRole("button", { name: "Enviar ação" });
function clickSend() {
  passSendGuard();
  act(() => sendButton().click());
}
const panelIsOpen = () => screen.getByTestId("match-panel").getAttribute("data-open") === "true";
const composerToggle = (name: RegExp) =>
  within(screen.getByRole("group", { name: "O que fazer" })).getByRole("button", { name });
/** O nick do círculo do painel (o único com `title`). */
const headNick = (name: string) => screen.queryByText(name, { selector: "[title]" });
const emptySlot = () => screen.getByTestId("empty-slot");

function renderPlayerPage() {
  return renderWithProviders(<GamePlayerPage token="fake-jwt-token" matchId="match-1" />);
}

beforeEach(() => {
  installFakeWebSocket();
  clock = freezeClock();

  server.use(
    http.get(`${baseUrl}/matches/:id`, () => HttpResponse.json({ match: matchApiFixture })),
    http.get(`${baseUrl}/matches/:id/map`, () =>
      HttpResponse.json({
        matchMap: { matchUuid: "match-1", mapUuid: mapApiFixture.id, attachedAt: "2026-06-04T00:00:00Z" },
      }),
    ),
    http.get(`${baseUrl}/maps/:id`, () => HttpResponse.json({ map: mapApiFixture })),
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
  cardDescending.current = false;
  piecesOnScreen.current = false;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("GamePlayerPage", () => {
  // O mestre fora (lobby_not_open → esperando): o tabuleiro não chega, e o jogador não vê o
  // mapa da campanha no lugar — a mesa espera.
  it("com o mestre fora, não desenha o mapa da campanha: espera o tabuleiro", async () => {
    renderPlayerPage();
    const ws = await waitForSocket();
    act(() => ws.onopen?.());
    act(() => ws.emit("lobby_not_open", {}));
    act(() => ws.onclose?.({ code: 4001 } as CloseEvent));
    await screen.findByText("O tabuleiro aparece quando o mestre abrir a sala.");
    expect(screen.queryByTestId("map-stub")).not.toBeInTheDocument();
  });

  it("a mesa abre com o painel fechado e sem véu em tela estreita", async () => {
    renderPlayerPage();
    const ws = await waitForSocket();
    act(() => ws.onopen?.());
    act(() =>
      ws.emit("map_full_state", {
        pieces: [], walls: [], visiblePolygons: [], fogMode: "explored", grid: mapApiFixture.grid, bg: null,
      }),
    );
    await screen.findByTestId("map-stub");
    expect(screen.getByTestId("match-panel")).toHaveAttribute("data-open", "false");
    expect(screen.queryByTestId("panel-scrim")).not.toBeInTheDocument();
  });

  it("conectando: diz que carrega o tabuleiro", async () => {
    renderPlayerPage();
    await screen.findByText("Carregando o tabuleiro…");
  });

  it("sem conexão: diz que o tabuleiro volta com a conexão", async () => {
    renderPlayerPage();
    const ws = await waitForSocket();
    act(() => ws.onopen?.());
    act(() => ws.onclose?.({ code: 1000 } as CloseEvent));
    await screen.findByText("Sem conexão com a sala. O tabuleiro aparece quando a conexão voltar.");
  });

  it("board_unavailable: avisa a falha e sem toast; o map_full_state seguinte desenha", async () => {
    renderPlayerPage();
    const ws = await waitForSocket();
    act(() => ws.onopen?.());
    act(() => ws.emit("error", { code: "board_unavailable", message: "the match board could not be loaded; reconnect to try again" }));
    await screen.findByText("Não foi possível carregar o tabuleiro da partida. Atualize a página para tentar de novo.");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.queryByTestId("map-stub")).not.toBeInTheDocument();

    act(() =>
      ws.emit("map_full_state", {
        grid: mapApiFixture.grid, bg: null, pieces: [], walls: [], visiblePolygons: [], fogMode: "explored",
      }),
    );
    await screen.findByTestId("map-stub");
    expect(screen.queryByText(/Não foi possível carregar o tabuleiro/)).not.toBeInTheDocument();
  });

  it("o tabuleiro chegou e o REST do mapa falhou: desenha mesmo assim", async () => {
    server.use(http.get(`${baseUrl}/maps/:id`, () => new HttpResponse(null, { status: 500 })));
    renderPlayerPage();
    const ws = await waitForSocket();
    act(() => ws.onopen?.());
    act(() =>
      ws.emit("map_full_state", {
        grid: mapApiFixture.grid, bg: null, pieces: [], walls: [], visiblePolygons: [], fogMode: "explored",
      }),
    );
    await screen.findByTestId("map-stub");
  });

  it("mostra o erro do servidor em vez de engoli-lo", async () => {
    renderPlayerPage();
    const ws = await waitForSocket();
    act(() => ws.onopen?.());
    act(() => ws.emit("error", { code: "forbidden", message: "Só o mestre pode fazer isso." }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/só o mestre/i);
  });

  it("aplica bars_updated e descarta snapshot atrasado", async () => {
    renderPlayerPage();
    // Espera participants (React Query) resolver (o painel de ação só monta com o personagem),
    // para nameOf("c1") já enxergar "Gon" —
    // senão o primeiro bars_updated chega antes do fetch, e a linha nasce com o id cru.
    await screen.findByLabelText("Compor ação");
    const ws = await waitForSocket();
    act(() => ws.onopen?.());
    act(() =>
      ws.emit("bars_updated", {
        seq: 5,
        prices: { action: 14 },
        characters: [],
        order: [{ actorId: "c1", bars: ["action"], key: 18 }],
      }),
    );
    // O jogador não vê a fila (order-row); o preço prova que o snapshot foi aplicado.
    expect(await screen.findByTestId("prices")).toHaveTextContent("⚔ 14");
    expect(screen.queryByTestId("order-row")).not.toBeInTheDocument();

    act(() => ws.emit("bars_updated", { seq: 2, prices: {}, characters: [], order: [] }));
    expect(screen.getByTestId("prices")).toHaveTextContent("⚔ 14");
  });

  // R33 regression (post-PR#67): Go serializes a nil slice as JSON `null`, not `[]` — an
  // empty round's bars_updated genuinely arrives with order/characters/prices null.
  // Without normalizeWire.ts, GeneralBar's `[...bars.order]` (and ActionBalances' `bars.characters`
  // lookup) throw "bars.order is not iterable" and take the whole page down.
  it("bars_updated com order/characters/prices null não derruba a página (R33)", async () => {
    renderPlayerPage();
    await screen.findByLabelText("Compor ação");
    const ws = await waitForSocket();
    act(() => ws.onopen?.());
    act(() =>
      ws.emit("bars_updated", {
        seq: 1,
        prices: null,
        characters: null,
        order: null,
      }),
    );

    // A página não crashou: a barra geral segue lá (sem a fila, que é do mestre) e os saldos também.
    expect(await screen.findByLabelText("Barra geral")).toBeInTheDocument();
    expect(screen.getByTestId("balance-action")).toBeInTheDocument();
    // Sem entradas na ordem projetada (order normalizou para []).
    expect(screen.queryByTestId("order-row")).not.toBeInTheDocument();
  });

  it("clica numa peça e Enviar ação manda enqueue_action com meu ator e o alvo clicado", async () => {
    renderPlayerPage();
    const ws = await waitForSocket();
    act(() => ws.onopen?.());
    act(() =>
      ws.emit("map_full_state", {
        grid: mapApiFixture.grid, bg: null,
        pieces: [
          { pieceId: "piece-c1", slot: { kind: "square", col: 1, row: 1 }, characterId: "c1", visible: true, z: 0 },
          { pieceId: "piece-c2", slot: { kind: "square", col: 2, row: 2 }, characterId: "c2", visible: true, z: 0 },
        ],
        walls: [],
        visiblePolygons: [],
        fogMode: "explored",
      }),
    );

    const targetButton = await screen.findByTestId("select-actor-c2");
    act(() => targetButton.click());

    // Alvo colado: só ataque — ninguém é obrigado a se mover.
    expect(composerToggle(/Atacar/)).toHaveAttribute("aria-pressed", "true");
    expect(composerToggle(/Mover/)).toHaveAttribute("aria-pressed", "false");
    expect(sendButton()).toHaveAttribute("aria-disabled", "false");
    clickSend();

    const calls = ws.send.mock.calls;
    const lastSend = calls[calls.length - 1]?.[0] as string;
    expect(JSON.parse(lastSend)).toEqual({
      type: "enqueue_action",
      payload: { actorId: "c1", targetId: ["c2"], attack: {} },
    });
  });

  // F3: o contrato diz que o servidor move a peça sozinho na abertura do turno (ou numa
  // fuga de reação) e emite piece_moved/piece_removed — antes disto useMatchWs só dava
  // warn em DEV e o tabuleiro nunca se mexia sozinho.
  it("piece_moved move a peça renderizada; um pieceId novo entra no tabuleiro (F3)", async () => {
    renderPlayerPage();
    const ws = await waitForSocket();
    act(() => ws.onopen?.());
    act(() =>
      ws.emit("map_full_state", {
        grid: mapApiFixture.grid, bg: null,
        pieces: [
          { pieceId: "piece-c1", slot: { kind: "square", col: 1, row: 1 }, characterId: "c1", visible: true, z: 0 },
        ],
        walls: [],
        visiblePolygons: [],
        fogMode: "explored",
      }),
    );
    const c1Button = await screen.findByTestId("select-actor-c1");
    expect(c1Button).toHaveAttribute("data-slot", JSON.stringify({ kind: "square", col: 1, row: 1 }));

    // O servidor move a peça existente sozinho (abertura do turno).
    act(() =>
      ws.emit("piece_moved", {
        pieceId: "piece-c1",
        slot: { kind: "square", col: 7, row: 7 },
        characterId: "c1",
        visible: true,
        z: 0,
      }),
    );
    await waitFor(() =>
      expect(screen.getByTestId("select-actor-c1")).toHaveAttribute(
        "data-slot",
        JSON.stringify({ kind: "square", col: 7, row: 7 }),
      ),
    );

    // Uma peça ainda não conhecida (entrou em campo de visão) é inserida, não ignorada.
    act(() =>
      ws.emit("piece_moved", {
        pieceId: "piece-c2",
        slot: { kind: "square", col: 3, row: 3 },
        characterId: "c2",
        visible: true,
        z: 0,
      }),
    );
    expect(await screen.findByTestId("select-actor-c2")).toHaveAttribute(
      "data-slot",
      JSON.stringify({ kind: "square", col: 3, row: 3 }),
    );

    // piece_removed some com ela de novo (saiu de campo de visão).
    act(() => ws.emit("piece_removed", { pieceId: "piece-c2" }));
    await waitFor(() =>
      expect(screen.queryByTestId("select-actor-c2")).not.toBeInTheDocument(),
    );
  });

  // Final review, Important 2/M3 (R28): o rascunho só some no ack que CORRESPONDE ao
  // envio do composer (clearsDraft:true) — não em qualquer action_enqueued que chegue.
  // O teste agora manda de verdade (clica Enviar ação) em vez de só emitir o ack solto, para
  // exercitar o FIFO de pendingSends que carrega essa metadata.
  it("rascunho persiste no localStorage e some quando o PRÓPRIO envio é confirmado (action_enqueued)", async () => {
    renderPlayerPage();
    const ws = await waitForSocket();
    act(() => ws.onopen?.());
    act(() =>
      ws.emit("map_full_state", {
        grid: mapApiFixture.grid, bg: null,
        pieces: [
          { pieceId: "piece-c1", slot: { kind: "square", col: 1, row: 1 }, characterId: "c1", visible: true, z: 0 },
          { pieceId: "piece-c2", slot: { kind: "square", col: 2, row: 2 }, characterId: "c2", visible: true, z: 0 },
        ],
        walls: [],
        visiblePolygons: [],
        fogMode: "explored",
      }),
    );

    const targetButton = await screen.findByTestId("select-actor-c2");
    act(() => targetButton.click());

    await waitFor(() => expect(storedDraft()?.act).toEqual({ targets: ["c2"] }));

    clickSend();

    act(() => ws.emit("action_enqueued", { actionId: "action-1" }));

    await waitFor(() => expect(storedDraft()).toBeNull());
  });

  // F10/B12: o servidor reiniciou e perdeu a fila. Uma declarada que ele não conhece sai da
  // lista; só depois do histórico buscado DEPOIS do match_full_state ela vira perda (aviso +
  // rascunho de volta) — ou some calada, se rodou durante a queda. NADA é reenviado (I7).
  describe("F10: declaradas seguem o servidor", () => {
    const wall = {
      id: "wall-1", p1: [0, 0], p2: [1, 0], wallType: "door", material: "wood",
      move: false, sense: "none", direction: "both", open: false, locked: false,
      hp: 10, maxHp: 10, resistance: 0, destroyed: false,
    };
    const board = (ws: FakeWS) =>
      act(() =>
        ws.emit("map_full_state", {
          grid: mapApiFixture.grid, bg: null,
          pieces: [
            { pieceId: "piece-c1", slot: { kind: "square", col: 1, row: 1 }, characterId: "c1", visible: true, z: 0 },
            { pieceId: "piece-c2", slot: { kind: "square", col: 2, row: 2 }, characterId: "c2", visible: true, z: 0 },
          ],
          walls: [wall],
          visiblePolygons: [],
          fogMode: "explored",
        }),
      );
    const declare = async (ws: FakeWS, pick: () => void, actionId: string) => {
      act(pick);
      clickSend();
      // Os toques seguintes não são o 2º de um toque duplo.
      passSendGuard();
      act(() => ws.emit("action_enqueued", { actionId }));
      await waitFor(() => expect(storedDraft()).toBeNull());
    };
    const attackC2 = () => screen.getByTestId("select-actor-c2").click();
    const fullState = (ws: FakeWS, extra: Record<string, unknown> = {}) =>
      act(() =>
        ws.emit("match_full_state", {
          roundMode: "Race", bars: { seq: 1, prices: {}, characters: [], order: [] }, ownQueue: [], ...extra,
        }),
      );
    const turnOf = (actionId: string) => ({
      scenes: [{
        uuid: "s1", category: "battle", briefDesc: "", createdAt: "2026-06-01T00:00:00Z",
        rounds: [{
          uuid: "r1", mode: "Race", createdAt: "2026-06-01T00:00:00Z",
          turns: [{
            uuid: "t1", createdAt: "2026-06-01T00:01:00Z", finishedAt: "2026-06-01T00:01:00Z",
            action: { uuid: actionId, actorId: "c1", reactionKind: "", targetId: ["c2"], attack: { weapon: "Fist" } },
            masterActions: [],
          }],
          events: [],
        }],
      }],
    });
    /** O 1º fetch (montagem) responde vazio; os seguintes, `later` — depois de `gate`, se houver. */
    const historyHandler = (later: Record<string, unknown>, gate?: Promise<void>) => {
      const calls = { n: 0 };
      server.use(
        http.get(`${baseUrl}/matches/:id/history`, async () => {
          calls.n += 1;
          if (calls.n === 1) return HttpResponse.json({ scenes: [] });
          if (gate) await gate;
          return HttpResponse.json(later);
        }),
      );
      return calls;
    };

    it("cancelar: Cancelar → confirmar envia cancel_action e a linha só some com o action_cancelled", async () => {
      renderPlayerPage();
      const ws = await waitForSocket();
      act(() => ws.onopen?.());
      board(ws);
      await declare(ws, attackC2, "action-1");
      expect(screen.getAllByTestId("declared-row")).toHaveLength(1);

      // A linha mora no Histórico, atrás do painel recolhido.
      act(() => screen.getByRole("button", { name: "Ver histórico" }).click());
      await user.click(await screen.findByRole("button", { name: "Cancelar" }));
      await user.click(await screen.findByRole("button", { name: "Cancelar ação" }));

      expect(ws.sent("cancel_action")).toHaveLength(1);
      expect(ws.sent("cancel_action")[0]).toEqual({ actionId: "action-1" });
      // Sem estado otimista: a linha espera a confirmação do servidor.
      expect(screen.getAllByTestId("declared-row")).toHaveLength(1);

      act(() => ws.emit("action_cancelled", { actionId: "action-1" }));
      await waitFor(() => expect(screen.queryAllByTestId("declared-row")).toHaveLength(0));
    });

    it("an action a status took out of the queue raises a notice that stays until closed", async () => {
      renderPlayerPage();
      const ws = await waitForSocket();
      act(() => ws.onopen?.());
      board(ws);
      await declare(ws, attackC2, "action-1");

      act(() => ws.emit("action_cancelled", { actionId: "action-1", blockedBy: ["stunned"] }));
      const notice = await waitFor(() => {
        const found = screen.getAllByRole("status").find((el) => /foi perdida/.test(el.textContent ?? ""));
        expect(found).toBeDefined();
        return found!;
      });
      expect(notice).toHaveTextContent(/^Sua ação Atacar Killua.* foi perdida porque você ficou atordoado\.$/);
      expect(screen.queryAllByTestId("declared-row")).toHaveLength(0);

      await user.click(within(notice).getByRole("button", { name: "Fechar aviso" }));
      expect(screen.queryAllByRole("status").some((el) => /foi perdida/.test(el.textContent ?? ""))).toBe(false);
    });

    it("action_restored takes the left-the-queue notice away and the action is declared again", async () => {
      renderPlayerPage();
      const ws = await waitForSocket();
      act(() => ws.onopen?.());
      board(ws);
      await declare(ws, attackC2, "action-1");
      act(() => ws.emit("action_cancelled", { actionId: "action-1", blockedBy: ["stunned"] }));
      await waitFor(() => {
        expect(screen.getAllByRole("status").some((el) => /foi perdida/.test(el.textContent ?? ""))).toBe(true);
      });

      act(() => ws.emit("action_restored", {
        actionId: "action-1",
        action: { uuid: "action-1", actorId: "c1", targetId: ["c2"], attack: { weapon: "Fist" } },
      }));
      await waitFor(() => {
        expect(screen.queryAllByRole("status").some((el) => /foi perdida/.test(el.textContent ?? ""))).toBe(false);
      });
      expect(screen.getAllByTestId("declared-row")).toHaveLength(1);
    });

    it("cancelling an action myself does not raise the notice", async () => {
      renderPlayerPage();
      const ws = await waitForSocket();
      act(() => ws.onopen?.());
      board(ws);
      await declare(ws, attackC2, "action-1");
      act(() => screen.getByRole("button", { name: "Ver histórico" }).click());
      await user.click(await screen.findByRole("button", { name: "Cancelar" }));
      await user.click(await screen.findByRole("button", { name: "Cancelar ação" }));
      act(() => ws.emit("action_cancelled", { actionId: "action-1" }));
      await waitFor(() => expect(screen.queryAllByTestId("declared-row")).toHaveLength(0));
      expect(screen.queryAllByRole("status").some((el) => /foi perdida/.test(el.textContent ?? ""))).toBe(false);
    });

    it("perdida de verdade: aviso, o rascunho volta e nada é reenviado", async () => {
      renderPlayerPage();
      const ws = await waitForSocket();
      act(() => ws.onopen?.());
      board(ws);
      await declare(ws, attackC2, "action-1");
      expect(ws.sent("enqueue_action")).toHaveLength(1);

      fullState(ws);

      const notice = await screen.findByText(/o servidor perdeu 1 ação/i);
      expect(notice).toHaveTextContent(/o rascunho voltou para o compositor/i);
      await waitFor(() => expect(storedDraft()?.act).toEqual({ targets: ["c2"] }));
      expect(ws.sent("enqueue_action")).toHaveLength(1);

      await user.click(screen.getByRole("button", { name: /fechar aviso/i }));
      expect(screen.queryByText(/o servidor perdeu/i)).not.toBeInTheDocument();
      expect(ws.sent("enqueue_action")).toHaveLength(1);
    });

    it("abriu e fechou durante a queda (está no histórico): some calada, sem rascunho de volta", async () => {
      const calls = historyHandler(turnOf("action-1"));
      renderPlayerPage();
      const ws = await waitForSocket();
      act(() => ws.onopen?.());
      board(ws);
      await declare(ws, attackC2, "action-1");

      fullState(ws);

      // A linha do turno só existe na resposta do fetch pós-reconexão: quando ela aparece,
      // a decisão já foi tomada.
      expect(await screen.findByText(/Turno de Gon/)).toBeInTheDocument();
      expect(calls.n).toBeGreaterThanOrEqual(2);
      await act(async () => {});
      expect(screen.queryByText(/o servidor perdeu/i)).not.toBeInTheDocument();
      expect(storedDraft()).toBeNull();
      expect(screen.queryAllByTestId("declared-row")).toHaveLength(0);
      expect(ws.sent("enqueue_action")).toHaveLength(1);
    });

    it("nada acontece antes do histórico pós-reconexão chegar", async () => {
      let release!: () => void;
      const gate = new Promise<void>((r) => { release = r; });
      const calls = historyHandler({ scenes: [] }, gate);
      renderPlayerPage();
      const ws = await waitForSocket();
      act(() => ws.onopen?.());
      board(ws);
      await declare(ws, attackC2, "action-1");

      fullState(ws);
      await waitFor(() => expect(calls.n).toBe(2));
      await act(async () => {});
      expect(screen.queryByText(/o servidor perdeu/i)).not.toBeInTheDocument();
      expect(storedDraft()).toBeNull();

      release();
      expect(await screen.findByText(/o servidor perdeu 1 ação/i)).toBeInTheDocument();
      await waitFor(() => expect(storedDraft()?.act).toEqual({ targets: ["c2"] }));
    });

    it("várias perdidas do mesmo ator: volta só a mais recente", async () => {
      renderPlayerPage();
      const ws = await waitForSocket();
      act(() => ws.onopen?.());
      board(ws);
      await declare(ws, attackC2, "action-1");
      // `at` é Date.now(): garante que a segunda é mais nova.
      await new Promise((r) => setTimeout(r, 5));
      await declare(ws, () => screen.getByTestId("empty-slot").click(), "action-2");

      fullState(ws);

      const notice = await screen.findByText(/o servidor perdeu 2 ações/i);
      expect(notice).toHaveTextContent(/o rascunho de 1 delas voltou/i);
      await waitFor(() => expect(storedDraft()).toMatchObject({ moveMode: "manual", to: [9, 9, 0] }));
      expect(storedDraft()?.act).toBeUndefined();
    });

    it("perdida de parede: o rascunho volta como o verbo sobre a parede", async () => {
      renderPlayerPage();
      const ws = await waitForSocket();
      act(() => ws.onopen?.());
      board(ws);
      await declare(ws, () => screen.getByTestId("wall-wall-1").click(), "action-wall-1");

      fullState(ws);

      const notice = await screen.findByText(/o servidor perdeu 1 ação/i);
      expect(notice).toHaveTextContent(/rascunho voltou/i);
      await waitFor(() => expect(storedDraft()?.act).toEqual({ targets: ["wall-1"], kind: "open" }));
    });

    it("rascunho já começado não é atropelado, e o aviso não diz que voltou", async () => {
      renderPlayerPage();
      const ws = await waitForSocket();
      act(() => ws.onopen?.());
      board(ws);
      await declare(ws, attackC2, "action-1");
      act(() => screen.getByTestId("empty-slot").click());
      await waitFor(() => expect(storedDraft()?.moveMode).toBe("manual"));

      fullState(ws);

      const notice = await screen.findByText(/o servidor perdeu 1 ação/i);
      expect(notice).not.toHaveTextContent(/rascunho voltou/i);
      expect(storedDraft()?.act).toBeUndefined();
    });

    it("declarada que o servidor ainda tem continua, sem aviso", async () => {
      renderPlayerPage();
      const ws = await waitForSocket();
      act(() => ws.onopen?.());
      board(ws);
      await declare(ws, () => screen.getByTestId("empty-slot").click(), "action-1");

      fullState(ws, { ownQueue: [{ actionId: "action-1", action: { uuid: "action-1", actorId: "c1" } }] });
      await act(async () => {});
      expect(screen.queryByText(/o servidor perdeu/i)).not.toBeInTheDocument();
      expect(screen.getAllByTestId("declared-row")).toHaveLength(1);
      expect(storedDraft()).toBeNull();
    });
  });

  // Uma recusa do servidor ao envio do composer (ex.: move_blocked) mantém o rascunho
  // inteiro — destino e alvo — para o jogador só corrigir o que o servidor recusou e
  // declarar de novo; nada some da lista de "declaradas" como se tivesse entrado na fila.
  it("recusa do servidor ao envio mantém o rascunho e libera Enviar ação de novo", async () => {
    renderPlayerPage();
    const ws = await waitForSocket();
    act(() => ws.onopen?.());
    act(() =>
      ws.emit("map_full_state", {
        grid: mapApiFixture.grid, bg: null,
        pieces: [
          { pieceId: "piece-c1", slot: { kind: "square", col: 1, row: 1 }, characterId: "c1", visible: true, z: 0 },
          { pieceId: "piece-c2", slot: { kind: "square", col: 2, row: 2 }, characterId: "c2", visible: true, z: 0 },
        ],
        walls: [],
        visiblePolygons: [],
        fogMode: "explored",
      }),
    );

    act(() => screen.getByTestId("select-actor-c2").click());
    // Com o cartão aberto a casa vazia escolhe o destino sem fechá-lo.
    act(() => emptySlot().click());

    await waitFor(() => {
      const draft = storedDraft();
      expect(draft.act.targets).toEqual(["c2"]);
      expect(draft.to).toEqual([9, 9, 0]);
    });

    expect(composerToggle(/Mover/)).toHaveAttribute("aria-pressed", "true");
    expect(composerToggle(/Atacar/)).toHaveAttribute("aria-pressed", "true");
    clickSend();
    const sent = JSON.parse(lastSent(ws) as string);
    expect(sent).toEqual({
      type: "enqueue_action",
      payload: {
        actorId: "c1",
        targetId: ["c2"],
        attack: {},
        move: { category: "Dash", from: [1, 1, 0], position: [9, 9, 0] },
      },
    });
    passSendGuard();
    act(() => railButton("Ação").click());
    expect(sendButton()).toHaveAttribute("aria-disabled", "true");

    act(() => ws.emit("error", { code: "move_blocked", message: "move blocked by a wall" }));

    await waitFor(() =>
      expect(sendButton()).toHaveAttribute("aria-disabled", "false"),
    );
    expect(storedDraft().to).toEqual([9, 9, 0]);
    expect(screen.queryByTestId("declared-row")).not.toBeInTheDocument();
  });

  // O pedido central da Fase 6 revisada: tocar em alguém longe liga "mover e atacar" com o
  // destino ao lado dele — mas o jogador pode desligar o movimento e atacar de onde está.
  it("alvo longe propõe aproximação; desligar Mover manda só o ataque", async () => {
    renderPlayerPage();
    const ws = await waitForSocket();
    act(() => ws.onopen?.());
    act(() =>
      ws.emit("map_full_state", {
        grid: mapApiFixture.grid, bg: null,
        pieces: [
          { pieceId: "piece-c1", slot: { kind: "square", col: 1, row: 1 }, characterId: "c1", visible: true, z: 0 },
          { pieceId: "piece-c2", slot: { kind: "square", col: 6, row: 1 }, characterId: "c2", visible: true, z: 0 },
        ],
        walls: [],
        visiblePolygons: [],
        fogMode: "explored",
      }),
    );

    act(() => screen.getByTestId("select-actor-c2").click());
    expect(composerToggle(/Mover/)).toHaveAttribute("aria-pressed", "true");
    expect(composerToggle(/Atacar/)).toHaveAttribute("aria-pressed", "true");
    expect(sendButton()).toHaveAttribute("aria-disabled", "false");

    act(() => composerToggle(/Mover/).click());
    expect(composerToggle(/Mover/)).toHaveAttribute("aria-pressed", "false");
    clickSend();
    expect(JSON.parse(lastSent(ws) as string)).toEqual({
      type: "enqueue_action",
      payload: { actorId: "c1", targetId: ["c2"], attack: {} },
    });
  });

  it("tocar num espaço vazio envia só movimento", async () => {
    renderPlayerPage();
    const ws = await waitForSocket();
    act(() => ws.onopen?.());
    act(() =>
      ws.emit("map_full_state", {
        grid: mapApiFixture.grid, bg: null,
        pieces: [
          { pieceId: "piece-c1", slot: { kind: "square", col: 1, row: 1 }, characterId: "c1", visible: true, z: 0 },
        ],
        walls: [],
        visiblePolygons: [],
        fogMode: "explored",
      }),
    );

    act(() => screen.getByTestId("empty-slot").click());
    expect(composerToggle(/Mover/)).toHaveAttribute("aria-pressed", "true");
    expect(composerToggle(/Atacar/)).toHaveAttribute("aria-pressed", "false");
    clickSend();
    expect(JSON.parse(lastSent(ws) as string)).toEqual({
      type: "enqueue_action",
      payload: { actorId: "c1", move: { category: "Dash", from: [1, 1, 0], position: [9, 9, 0] } },
    });
    act(() => ws.emit("action_enqueued", { actionId: "action-9" }));
    expect(await screen.findByTestId("declared-row")).toHaveTextContent("na fila");
  });

  // A parede é alvo do compositor, como uma peça (o menu de parede saiu): o toque a marca, o
  // verbo padrão de uma porta fechada é Abrir, e Enviar ação manda enqueue_action com meu actorId e
  // `interact` — o ack, como qualquer envio do compositor, limpa o rascunho.
  it("tocar numa parede faz dela o alvo do compositor; Enviar ação manda interact com meu actorId", async () => {
    renderPlayerPage();
    const ws = await waitForSocket();
    act(() => ws.onopen?.());
    act(() =>
      ws.emit("map_full_state", {
        grid: mapApiFixture.grid, bg: null,
        pieces: [
          { pieceId: "piece-c1", slot: { kind: "square", col: 1, row: 1 }, characterId: "c1", visible: true, z: 0 },
          { pieceId: "piece-c2", slot: { kind: "square", col: 2, row: 2 }, characterId: "c2", visible: true, z: 0 },
        ],
        walls: [
          {
            id: "wall-1", p1: [0, 0], p2: [1, 0], wallType: "door", material: "wood",
            move: false, sense: "none", direction: "both", open: false, locked: false,
            hp: 10, maxHp: 10, resistance: 0, destroyed: false,
          },
        ],
        visiblePolygons: [],
        fogMode: "explored",
      }),
    );

    const wallButton = await screen.findByTestId("wall-wall-1");
    act(() => wallButton.click());
    await waitFor(() => expect(storedDraft()?.act).toEqual({ targets: ["wall-1"], kind: "open" }));
    expect(screen.getByRole("radiogroup", { name: "O que fazer" })).toBeInTheDocument();

    clickSend();
    const calls = ws.send.mock.calls.map((c) => JSON.parse(c[0] as string));
    const wallSend = calls.find((m) => m.payload?.targetId?.[0] === "wall-1");
    expect(wallSend?.type).toBe("enqueue_action");
    expect(wallSend?.payload).toMatchObject({ actorId: "c1", targetId: ["wall-1"], interact: { kind: "open" } });
    expect(wallSend?.payload).not.toHaveProperty("attack");

    act(() => ws.emit("action_enqueued", { actionId: "action-wall-1" }));
    await waitFor(() => expect(storedDraft()).toBeNull());
  });

  // Golpe em área: segurar numa parede a junta aos alvos que já havia (um personagem aqui).
  // Com mais de um alvo a ação é ataque — sai `attack`, nunca `interact`.
  it("segurar numa parede a junta a um personagem: Enviar ação manda um ataque com os dois alvos", async () => {
    renderPlayerPage();
    const ws = await waitForSocket();
    act(() => ws.onopen?.());
    act(() =>
      ws.emit("map_full_state", {
        grid: mapApiFixture.grid, bg: null,
        pieces: [
          { pieceId: "piece-c1", slot: { kind: "square", col: 1, row: 1 }, characterId: "c1", visible: true, z: 0 },
          { pieceId: "piece-c2", slot: { kind: "square", col: 2, row: 2 }, characterId: "c2", visible: true, z: 0 },
        ],
        walls: [
          {
            id: "wall-1", p1: [0, 0], p2: [1, 0], wallType: "door", material: "wood",
            move: false, sense: "none", direction: "both", open: false, locked: false,
            hp: 10, maxHp: 10, resistance: 0, destroyed: false,
          },
        ],
        visiblePolygons: [],
        fogMode: "explored",
      }),
    );

    act(() => screen.getByTestId("select-actor-c2").click());
    fireEvent.contextMenu(await screen.findByTestId("wall-wall-1"));
    await waitFor(() => expect(storedDraft()?.act?.targets).toEqual(["c2", "wall-1"]));
    expect(screen.queryByRole("radiogroup", { name: "O que fazer" })).not.toBeInTheDocument();

    clickSend();
    const calls = ws.send.mock.calls.map((c) => JSON.parse(c[0] as string));
    const sent = calls.find((m) => m.type === "enqueue_action");
    expect(sent?.payload).toMatchObject({ actorId: "c1", targetId: ["c2", "wall-1"], attack: {} });
    expect(sent?.payload).not.toHaveProperty("interact");
  });

  // Final review, Important 2(b): Enviar ação não pode ficar habilitado enquanto o socket
  // não está "connected" — enfileirar ali seria descartado em silêncio por sendRaw.
  it("Enviar ação fica desabilitado enquanto o socket não está conectado", async () => {
    renderPlayerPage();
    const ws = await waitForSocket();
    // Sem chamar ws.onopen(): status continua "connecting", nunca "connected".
    act(() =>
      ws.emit("map_full_state", {
        grid: mapApiFixture.grid, bg: null,
        pieces: [
          { pieceId: "piece-c1", slot: { kind: "square", col: 1, row: 1 }, characterId: "c1", visible: true, z: 0 },
          { pieceId: "piece-c2", slot: { kind: "square", col: 2, row: 2 }, characterId: "c2", visible: true, z: 0 },
        ],
        walls: [],
        visiblePolygons: [],
        fogMode: "explored",
      }),
    );
    const targetButton = await screen.findByTestId("select-actor-c2");
    act(() => targetButton.click());
    // O socket caiu de vez (fechamento normal): nada de reconexão, o envio trava.
    act(() => ws.onclose?.({ code: 1000 } as CloseEvent));

    // Sala sem conexão: indisponível, com o motivo no painel.
    await waitFor(() => expect(sendButton()).toHaveAttribute("aria-disabled", "true"));
    expect(screen.getByTestId("composer-hint")).not.toBeEmptyDOMElement();
    const before = ws.send.mock.calls.length;
    clickSend();
    expect(ws.send.mock.calls).toHaveLength(before);
  });

  it("map taps do not edit the draft while the composer is unavailable", async () => {
    renderPlayerPage();
    const ws = await waitForSocket();
    act(() => ws.onopen?.());
    act(() =>
      ws.emit("map_full_state", {
        grid: mapApiFixture.grid, bg: null,
        pieces: [
          { pieceId: "piece-c1", slot: { kind: "square", col: 1, row: 1 }, characterId: "c1", visible: true, z: 0 },
          { pieceId: "piece-c2", slot: { kind: "square", col: 2, row: 2 }, characterId: "c2", visible: true, z: 0 },
        ],
        walls: [],
        visiblePolygons: [],
        fogMode: "explored",
      }),
    );
    act(() => screen.getByTestId("select-actor-c2").click());
    await waitFor(() => expect(storedDraft()?.act).toEqual({ targets: ["c2"] }));

    // A sala fecha: o mapa continua na tela, mas o compositor está indisponível.
    act(() => ws.onclose?.({ code: 1000 } as CloseEvent));
    await waitFor(() => expect(sendButton()).toHaveAttribute("aria-disabled", "true"));
    // A 1ª casa vazia só fecha o cartão; a 2ª, com ele fechado, escolheria um destino.
    act(() => emptySlot().click());
    act(() => emptySlot().click());
    act(() => screen.getByTestId("select-actor-c1").click());
    expect(storedDraft()?.moveMode).toBe("approach");
    expect(storedDraft()?.act).toEqual({ targets: ["c2"] });
  });

  // M4: sem isto, um link lento deixaria o jogador enviar de novo antes do ack
  // do primeiro envio, enfileirando a mesma ação duas vezes.
  it("Enviar ação fica desabilitado enquanto o meu próprio envio ainda não teve ack", async () => {
    renderPlayerPage();
    const ws = await waitForSocket();
    act(() => ws.onopen?.());
    act(() =>
      ws.emit("map_full_state", {
        grid: mapApiFixture.grid, bg: null,
        pieces: [
          { pieceId: "piece-c1", slot: { kind: "square", col: 1, row: 1 }, characterId: "c1", visible: true, z: 0 },
          { pieceId: "piece-c2", slot: { kind: "square", col: 2, row: 2 }, characterId: "c2", visible: true, z: 0 },
        ],
        walls: [],
        visiblePolygons: [],
        fogMode: "explored",
      }),
    );
    const targetButton = await screen.findByTestId("select-actor-c2");
    act(() => targetButton.click());

    expect(sendButton()).toHaveAttribute("aria-disabled", "false");
    clickSend();

    // Ainda sem o ack: um segundo envio (mesmo ator) tem que estar bloqueado.
    passSendGuard();
    act(() => railButton("Ação").click());
    expect(sendButton()).toHaveAttribute("aria-disabled", "true");
    clickSend();
    expect(ws.sent("enqueue_action")).toHaveLength(1);

    // O ack chega e limpa o rascunho (R28, clearsDraft:true por padrão do composer) — a
    // trava de "envio pendente" solta; escolher um novo alvo já habilita Enviar ação de novo,
    // provando que não é mais o pendingSend que está travando.
    act(() => ws.emit("action_enqueued", { actionId: "action-1" }));
    passSendGuard();
    act(() => targetButton.click());
    expect(sendButton()).toHaveAttribute("aria-disabled", "false");
  });

  it("keeps the round send button looking normal, but sends nothing, while the card still slides down", async () => {
    renderPlayerPage();
    const ws = await waitForSocket();
    act(() => ws.onopen?.());
    act(() =>
      ws.emit("map_full_state", {
        grid: mapApiFixture.grid, bg: null,
        pieces: [
          { pieceId: "piece-c1", slot: { kind: "square", col: 1, row: 1 }, characterId: "c1", visible: true, z: 0 },
          { pieceId: "piece-c2", slot: { kind: "square", col: 2, row: 2 }, characterId: "c2", visible: true, z: 0 },
        ],
        walls: [],
        visiblePolygons: [],
        fogMode: "explored",
      }),
    );
    act(() => screen.getByTestId("select-actor-c2").click());
    expect(sendButton()).toHaveAttribute("aria-disabled", "false");

    // Abrir a ficha fecha o cartão; ele ainda desce: o botão fica com o aspecto normal, mas não envia.
    cardDescending.current = true;
    act(() => railButton("Ficha").click());
    expect(sendButton()).toHaveAttribute("aria-disabled", "false");
    clickSend();
    expect(ws.sent("enqueue_action")).toHaveLength(0);

    // A descida acabou: volta o item Ação, sem botão redondo.
    cardDescending.current = false;
    act(() => railButton("Ficha").click());
    expect(screen.queryByRole("button", { name: "Enviar ação" })).not.toBeInTheDocument();
  });

  it("passa draggablePieceIds vazio ao mapa — o servidor decide onde a peça para (I1)", async () => {
    renderPlayerPage();
    const ws = await waitForSocket();
    act(() => {
      ws.onopen?.();
      ws.emit("map_full_state", { pieces: [], walls: [], visiblePolygons: [], fogMode: "explored", grid: mapApiFixture.grid, bg: null });
    });
    expect(await screen.findByTestId("map-stub")).toHaveAttribute(
      "data-draggable-piece-ids",
      "[]",
    );
  });

  // F6 (B4): um personagem escondido pelo fog do jogador (participante sem peça
  // visível para ele) não aparece na lista de Personagens — só quem tem peça projetada
  // no canvas dele (após o fog do servidor) mais o próprio personagem, mesmo sem peça.
  it("Personagens do jogador esconde quem o fog não mostra (F6)", async () => {
    renderPlayerPage();
    const ws = await waitForSocket();
    act(() => ws.onopen?.());
    // Só a peça do próprio personagem (c1/Gon) chega — c2/Killua nunca teve peça
    // projetada para este jogador (fog escondeu).
    act(() =>
      ws.emit("map_full_state", {
        grid: mapApiFixture.grid, bg: null,
        pieces: [
          { pieceId: "piece-c1", slot: { kind: "square", col: 1, row: 1 }, characterId: "c1", visible: true, z: 0 },
        ],
        walls: [],
        visiblePolygons: [],
        fogMode: "explored",
      }),
    );

    const toggle = await screen.findByRole("button", { name: "Ver histórico" });
    act(() => toggle.click());
    act(() => screen.getByRole("button", { name: "Personagens" }).click());

    const aside = screen.getByTestId("match-aside");
    expect(await within(aside).findByText("Gon")).toBeInTheDocument();
    expect(within(aside).queryByText("Killua")).not.toBeInTheDocument();

    // Assim que o servidor passa a mandar Killua nas barras (ele entrou na vista), ele aparece;
    // quando sai delas, some — a lista segue a visão, não a peça no mapa.
    const barsWith = (seq: number, ids: string[]) =>
      act(() =>
        ws.emit("bars_updated", {
          seq, prices: {}, order: [],
          characters: ids.map((characterId) => ({ characterId, carry: 0, bars: [] })),
        }),
      );
    barsWith(1, ["c1", "c2"]);
    expect(await within(aside).findByText("Killua")).toBeInTheDocument();
    barsWith(2, ["c1"]);
    expect(within(aside).queryByText("Killua")).not.toBeInTheDocument();
  });

  it("o aside abre em Histórico (padrão) e o rail tem Ação e Ficha (F3)", async () => {
    renderPlayerPage();

    // A gaveta começa fechada por CSS (R24: o mapa precisa estar visível no celular no
    // primeiro render) — abrir pelo controle do topbar antes de checar a aba padrão.
    const toggle = await screen.findByRole("button", { name: "Ver histórico" });
    act(() => toggle.click());

    const historicoTab = await screen.findByRole("button", { name: "Histórico" });
    expect(historicoTab).toHaveAttribute("aria-pressed", "true");
    // F3: o rail ganhou o item Ficha, ao lado de Ação.
    expect(
      screen.getAllByRole("button", { name: /^(ação|ficha|inventário|nen)$/i }),
    ).toHaveLength(2);
  });

  // F3: a ficha do próprio personagem abre dentro da partida, no painel — nunca navega
  // para fora dela.
  it("F3: Ficha no rail abre a ficha do próprio personagem dentro da partida", async () => {
    renderPlayerPage();
    const ws = await waitForSocket();
    act(() => ws.onopen?.());

    await user.click(screen.getByRole("button", { name: /Ficha/ }));
    expect(await screen.findByTestId("match-sheet")).toBeInTheDocument();
  });

  describe("the player's own sheet by screen size", () => {
    const zone = () => screen.getByTestId("match-sheet-zone");
    const panel = () => screen.getByTestId("match-panel");
    async function openBoard() {
      renderPlayerPage();
      const ws = await waitForSocket();
      act(() => ws.onopen?.());
      act(() =>
        ws.emit("map_full_state", {
          grid: mapApiFixture.grid, bg: null,
          pieces: [{ pieceId: "piece-c1", slot: { kind: "square", col: 1, row: 1 }, characterId: "c1", visible: true, z: 0 }],
          walls: [],
          visiblePolygons: [],
          fogMode: "explored",
        }),
      );
      await screen.findByTestId("map-stub");
      return ws;
    }

    it("opens the player's own sheet as a bottom sheet on a portrait phone", async () => {
      await openBoard();
      await user.click(railButton("Ficha"));
      expect(zone()).toHaveAttribute("data-open", "true");
      expect(within(zone()).getByTestId("match-sheet")).toBeInTheDocument();
      expect(panel()).toHaveAttribute("data-open", "false");
      expect(railButton("Ficha")).toHaveAttribute("aria-pressed", "true");
    });

    it("closes the Ação panel when the bottom sheet opens and the sheet when Ação opens", async () => {
      await openBoard();
      await user.click(railButton("Ação"));
      expect(panel()).toHaveAttribute("data-open", "true");
      await user.click(railButton("Ficha"));
      expect(panel()).toHaveAttribute("data-open", "false");
      await user.click(railButton("Ação"));
      expect(zone()).toHaveAttribute("data-open", "false");
      expect(panel()).toHaveAttribute("data-open", "true");
    });

    it("on a portrait phone, opening the Histórico drawer closes the sheet and vice versa", async () => {
      await openBoard();
      const headerHistory = () => screen.getByRole("button", { name: /(Ver|Ocultar) histórico/ });
      await user.click(railButton("Ficha"));
      expect(zone()).toHaveAttribute("data-open", "true");

      await user.click(headerHistory());
      expect(screen.getByTestId("match-aside")).toHaveAttribute("data-open", "true");
      expect(zone()).toHaveAttribute("data-open", "false");

      await user.click(railButton("Ficha"));
      expect(zone()).toHaveAttribute("data-open", "true");
      expect(screen.getByTestId("match-aside")).toHaveAttribute("data-open", "false");
    });

        it("closes the bottom sheet from the close button, the map and the Ficha item", async () => {
      await openBoard();
      await user.click(railButton("Ficha"));
      await user.click(screen.getByRole("button", { name: "Fechar a ficha" }));
      expect(zone()).toHaveAttribute("data-open", "false");
      expect(railButton("Ficha")).toHaveFocus();

      await user.click(railButton("Ficha"));
      await user.click(screen.getByTestId("sheet-scrim"));
      expect(zone()).toHaveAttribute("data-open", "false");
      expect(storedDraft()).toBeNull();

      await user.click(railButton("Ficha"));
      act(() => screen.getByTestId("select-actor-c1").click());
      expect(zone()).toHaveAttribute("data-open", "false");
      expect(screen.getByTestId("map-stub").getAttribute("data-target-piece-ids")).not.toContain("piece-c1");

      await user.click(railButton("Ficha"));
      await user.click(railButton("Ficha"));
      expect(zone()).toHaveAttribute("data-open", "false");
    });

    it("keeps the Ação panel independent from the sheet on widescreen", async () => {
      mockScreen({ width: 1920, height: 1080 });
      await openBoard();
      expect(panel()).toHaveAttribute("data-open", "true");
      await user.click(railButton("Ficha"));
      expect(zone()).toHaveAttribute("data-open", "true");
      expect(panel()).toHaveAttribute("data-open", "true");
      expect(within(panel()).queryByTestId("match-sheet")).not.toBeInTheDocument();
      expect(railButton("Ação")).toHaveAttribute("aria-pressed", "true");
      expect(railButton("Ficha")).toHaveAttribute("aria-pressed", "true");
    });

    it("uses the phone's sheet on a portrait tablet, beside an open Histórico column", async () => {
      mockScreen({ width: 753, height: 1205 });
      await openBoard();
      const headerHistory = () => screen.getByRole("button", { name: /(Ver|Ocultar) histórico/ });
      await user.click(headerHistory());
      await user.click(railButton("Ficha"));
      expect(zone()).toHaveAttribute("data-open", "true");
      expect(panel()).toHaveAttribute("data-open", "false");
      // No tablet em pé o Histórico é coluna: a ficha não o fecha.
      expect(screen.getByTestId("match-aside")).toHaveAttribute("data-open", "true");
    });

    it("opens the Histórico expanded on a narrow landscape screen and the width button docks it", async () => {
      mockScreen({ width: 907, height: 427 });
      await openBoard();
      await user.click(screen.getByRole("button", { name: /(Ver|Ocultar) histórico/ }));
      expect(screen.getByTestId("match-aside")).toHaveAttribute("data-aside-mode", "expanded");
      expect(screen.getByTestId("aside-expand-scrim")).toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: "Reduzir o Histórico" }));
      expect(screen.getByTestId("match-aside")).toHaveAttribute("data-aside-mode", "docked");
      expect(screen.queryByTestId("aside-expand-scrim")).toBeNull();
    });

    it("keeps the sheet in the panel on a regular desktop", async () => {
      mockScreen({ width: 1400, height: 900 });
      await openBoard();
      await user.click(railButton("Ficha"));
      expect(screen.getAllByTestId("match-sheet")).toHaveLength(1);
      expect(within(panel()).getByTestId("match-sheet")).toBeInTheDocument();
      expect(panel()).toHaveAttribute("data-open", "true");
      expect(screen.queryByTestId("match-sheet-zone")).not.toBeInTheDocument();
    });

    it("keeps the sheet open when the screen changes size", async () => {
      const screenMock = mockScreen({ width: 390, height: 800 });
      await openBoard();
      await user.click(railButton("Ficha"));
      screenMock.resize({ width: 1400, height: 900 });
      expect(screen.queryByTestId("match-sheet-zone")).not.toBeInTheDocument();
      expect(panel()).toHaveAttribute("data-open", "true");
      expect(within(panel()).getByTestId("match-sheet")).toBeInTheDocument();

      screenMock.resize({ width: 390, height: 800 });
      expect(zone()).toHaveAttribute("data-open", "true");
      expect(within(zone()).getByTestId("match-sheet")).toBeInTheDocument();
      expect(panel()).toHaveAttribute("data-open", "false");
    });
  });

  it("F3: a ficha mostra o HP ao vivo", async () => {
    renderPlayerPage();
    const ws = await waitForSocket();
    act(() => ws.onopen?.());

    await user.click(screen.getByRole("button", { name: /Ficha/ }));
    await screen.findByTestId("match-sheet");
    act(() => {
      ws.emit("character_hp_changed", { characterId: "c1", hp: 7, maxHp: 30, hpChange: -3 });
    });
    const sheet = screen.getByTestId("match-sheet");
    expect(await within(sheet).findAllByText(/7\/30/)).toHaveLength(1);
  });

  // F4: a aba Histórico vem do REST; cada turn_closed invalida e rebusca a mesma query.
  it("F4: o Histórico mostra os turnos do REST e rebusca a cada turn_closed", async () => {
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
                action: { uuid: "a1", actorId: "c1", reactionKind: "", targetId: ["c2"], attack: {} },
                masterActions: [],
              }],
              events: [],
            }],
          }],
        });
      }),
    );
    renderPlayerPage();
    const ws = await waitForSocket();
    act(() => ws.onopen?.());

    const toggle = await screen.findByRole("button", { name: "Ver histórico" });
    act(() => toggle.click());
    expect(await screen.findByText("Turno de Gon — atacou Killua")).toBeInTheDocument();
    expect(calls).toBe(1);

    act(() => ws.emit("turn_closed", { turnId: "t2" }));
    await vi.waitFor(() => expect(calls).toBe(2));
  });

  // A master action entre turnos chega ao jogador como notícia de tabuleiro (piece_moved,
  // wall_state_changed…) ANTES de ser gravada: rebuscar ali voltava sem ela. Quem rebusca é o
  // `master_action_recorded`, que o servidor manda depois do insert.
  it("o histórico rebusca no master_action_recorded, não na peça mexida", async () => {
    let calls = 0;
    server.use(
      http.get(`${baseUrl}/matches/:id/history`, () => {
        calls++;
        return HttpResponse.json({ scenes: [] });
      }),
    );
    renderPlayerPage();
    const ws = await waitForSocket();
    act(() => ws.onopen?.());
    await vi.waitFor(() => expect(calls).toBe(1));
    const moved = { pieceId: "piece-c2", slot: { kind: "square", col: 3, row: 3 }, characterId: "c2", visible: true, z: 0 };

    act(() => ws.emit("piece_moved", moved));
    act(() => ws.emit("wall_state_changed", { wallId: "w1", open: true, locked: false }));
    await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
    expect(calls).toBe(1);

    act(() => ws.emit("master_action_recorded", { kind: "movePiece" }));
    await vi.waitFor(() => expect(calls).toBe(2));
  });

  // F4, fix round 1: o refetch do turn_closed roda no MESMO stack síncrono que carimba o
  // receivedAt — o relógio parado reproduz o caso comum (mesmo milissegundo). O turno fechado
  // aparece uma vez só (pelo REST), e a linha ♥ que o servidor manda antes do turn_closed sai.
  it("F4: turno fechado no mesmo milissegundo do refetch aparece uma vez, sem a linha ♥", async () => {
    let calls = 0;
    const closed = {
      uuid: "t1", createdAt: "2026-06-01T00:01:00Z", finishedAt: "2026-06-01T00:01:00Z",
      action: { uuid: "a1", actorId: "c1", reactionKind: "", targetId: ["c2"], attack: {} },
      masterActions: [],
      resolution: {
        isSettled: true,
        targets: [{
          targetId: "c2", avoided: false, defended: false, dodgeTotal: 0, defenseTotal: 0,
          rawDamage: 3, defenseApplied: 0, projectedDamage: 3,
        }],
      },
    };
    server.use(
      http.get(`${baseUrl}/matches/:id/history`, () => {
        calls++;
        return HttpResponse.json({
          scenes: [{
            uuid: "s1", category: "battle", briefDesc: "", createdAt: "2026-06-01T00:00:00Z",
            rounds: [{ uuid: "r1", mode: "Race", createdAt: "2026-06-01T00:00:00Z", turns: calls >= 2 ? [closed] : [], events: [] }],
          }],
        });
      }),
    );
    renderPlayerPage();
    const ws = await waitForSocket();
    act(() => ws.onopen?.());
    const toggle = await screen.findByRole("button", { name: "Ver histórico" });
    act(() => toggle.click());
    await vi.waitFor(() => expect(calls).toBe(1));
    await screen.findByText("Cena: Batalha");

    const now = vi.spyOn(Date, "now").mockReturnValue(Date.parse("2026-06-01T00:01:00Z"));
    try {
      act(() => {
        ws.emit("character_hp_changed", { characterId: "c2", hp: 7, maxHp: 10, hpChange: -3 });
        ws.emit("turn_closed", { turnId: "t1" });
      });
      await vi.waitFor(() => expect(calls).toBe(2));
      expect(await screen.findByText(`Turno de Gon — atacou Killua · Killua −3`)).toBeInTheDocument();
      const rows = screen.getAllByTestId("event-row");
      expect(rows).toHaveLength(2);
      expect(rows[0]).toHaveTextContent("Cena: Batalha");
      expect(screen.queryByText(/♥/)).toBeNull();
    } finally {
      now.mockRestore();
    }
  });

  it("the history shows status events (names from characters), in the turn card too, and never offers Revelar", async () => {
    const at = (t: string) => `2026-06-01T${t}Z`;
    const effect = (id: string, kind: string, extra: Record<string, unknown> = {}) => ({ id, kind, params: {}, appliedAt: at("00:00:00"), ...extra });
    server.use(
      http.get(`${baseUrl}/matches/:id/history`, () =>
        HttpResponse.json({
          characters: { stranger: { nickName: "Forasteiro" } },
          scenes: [{
            uuid: "s1", category: "battle", briefDesc: "", createdAt: at("00:00:00"),
            rounds: [{
              uuid: "r1", mode: "Race", createdAt: at("00:00:00"),
              events: [{
                uuid: "re1", kind: "statusEffect", createdAt: at("00:00:30"),
                statusEffect: { uuid: "u1", change: "applied", characterId: "stranger", happenedAt: at("00:00:30"), statusEffect: effect("e1", "restrained") },
              }],
              turns: [{
                uuid: "t1", createdAt: at("00:01:00"), finishedAt: at("00:01:00"),
                action: { uuid: "a1", actorId: "c1", reactionKind: "" }, masterActions: [],
                statusEffects: [
                  { uuid: "u2", change: "applied", characterId: "c2", happenedAt: at("00:00:50"), statusEffect: effect("e2", "dead") },
                  { uuid: "u3", change: "removed", characterId: "c1", happenedAt: at("00:00:55"), statusEffect: effect("e3", "stunned", { params: { points: 2 }, alias: "Em choque" }) },
                ],
              }],
            }],
          }],
        }),
      ),
    );
    renderPlayerPage();
    const ws = await waitForSocket();
    act(() => ws.onopen?.());
    act(() => screen.getByRole("button", { name: "Ver histórico" }).click());

    expect(await screen.findByText("Forasteiro ficou preso.")).toBeInTheDocument();
    const turn = screen.getAllByTestId("event-row").find((r) => r.dataset.kind === "turn")!;
    expect(turn).toHaveTextContent("Killua morreu.");
    expect(turn).toHaveTextContent("Gon não está mais atordoado (Atordoado 2 · Em choque).");
    expect(screen.queryByRole("button", { name: /Revelar/ })).not.toBeInTheDocument();
    expect(screen.queryByText("Escondido")).not.toBeInTheDocument();
  });

  // F5: MatchCharactersSidebar sempre renderiza CharacterSidebarItem — um participante sem
  // `private` (um NPC, aqui) usa só o dado público (toSidebarCharacter) e ganha o selo NPC.
  it("Personagens do jogador: um NPC sem private mostra o card com o selo NPC (F5)", async () => {
    server.use(
      http.get(`${baseUrl}/matches/:id/participants`, () =>
        HttpResponse.json({
          participants: [
            ...participantsFixture,
            {
              uuid: "p-npc",
              joinedAt: "2026-06-01T00:00:00Z",
              characterSheet: {
                uuid: "npc-1",
                nickName: "Guarda",
                masterUuid: "master-1",
                createdAt: "",
                updatedAt: "",
              },
            },
          ],
        }),
      ),
    );
    renderPlayerPage();
    const ws = await waitForSocket();
    act(() => ws.onopen?.());
    // O NPC não é "meu" (sem playerUuid) — precisa estar nas barras (o jogador o enxerga) para entrar na lista.
    act(() =>
      ws.emit("bars_updated", {
        seq: 1, prices: {}, order: [],
        characters: [{ characterId: "npc-1", carry: 0, bars: [] }],
      }),
    );

    const toggle = await screen.findByRole("button", { name: "Ver histórico" });
    act(() => toggle.click());
    act(() => screen.getByRole("button", { name: "Personagens" }).click());

    expect(await screen.findByTestId("character-row-npc-1")).toBeInTheDocument();
    expect(screen.getByText("NPC")).toBeInTheDocument();
  });

  describe("NPC cards (npc_cards)", () => {
    let restoreMotion = () => {};
    beforeEach(() => {
      restoreMotion = mockReducedMotion(true);
    });
    afterEach(() => restoreMotion());
    const card = (characterId: string, nickName: string, avatarUrl?: string) => ({
      characterId, nickName, masterUuid: "master-1", ...(avatarUrl ? { avatarUrl } : {}),
    });
    const showNpc = (ws: FakeWS) => {
      act(() =>
        ws.emit("map_full_state", {
          grid: mapApiFixture.grid, bg: null,
          pieces: [
            { pieceId: "piece-c1", slot: { kind: "square", col: 1, row: 1 }, characterId: "c1", visible: true, z: 0 },
            { pieceId: "piece-npc-1", slot: { kind: "square", col: 2, row: 2 }, characterId: "npc-1", visible: true, z: 0 },
          ],
          walls: [], visiblePolygons: [], fogMode: "explored",
        }),
      );
      act(() =>
        ws.emit("bars_updated", {
          seq: 1, prices: {}, order: [],
          characters: [{ characterId: "c1", carry: 0, bars: [] }, { characterId: "npc-1", carry: 0, bars: [] }],
        }),
      );
    };
    const openRoster = async () => {
      act(() => screen.getByRole("button", { name: "Ver histórico" }).click());
      act(() => screen.getByRole("button", { name: "Personagens" }).click());
    };
    const boot = async () => {
      renderPlayerPage();
      const ws = await waitForSocket();
      act(() => ws.onopen?.());
      return ws;
    };

    it("an NPC without a card is Desconhecido in the panel and in the Personagens list (the REST list has no NPC)", async () => {
      const ws = await boot();
      showNpc(ws);
      await screen.findByTestId("map-stub");
      act(() => railButton("Ação").click());
      act(() => screen.getByTestId("select-actor-npc-1").click());
      expect(headNick("Desconhecido")).toBeInTheDocument();
      await openRoster();
      const row = await screen.findByTestId("character-row-npc-1");
      expect(within(row).getByText("Desconhecido")).toBeInTheDocument();
      expect(within(row).getByText("NPC")).toBeInTheDocument();
    });

    it("the card that arrives before bars_updated names the NPC in the panel and in the list, with its face", async () => {
      const ws = await boot();
      act(() => ws.emit("npc_cards", { cards: [card("npc-1", "Uvogin", "https://cdn.test/uvogin.png")] }));
      showNpc(ws);
      await screen.findByTestId("map-stub");
      act(() => railButton("Ação").click());
      act(() => screen.getByTestId("select-actor-npc-1").click());
      expect(headNick("Uvogin")).toBeInTheDocument();
      expect(headNick("Desconhecido")).toBeNull();
      await openRoster();
      const row = await screen.findByTestId("character-row-npc-1");
      expect(within(row).getByText("Uvogin")).toBeInTheDocument();
      expect(row.querySelector('img[src="https://cdn.test/uvogin.png"]')).not.toBeNull();
    });

    it("a card that arrives after the NPC was already on the table renames it", async () => {
      const ws = await boot();
      showNpc(ws);
      await openRoster();
      const row = await screen.findByTestId("character-row-npc-1");
      expect(within(row).getByText("Desconhecido")).toBeInTheDocument();
      act(() => ws.emit("npc_cards", { cards: [card("npc-1", "Uvogin")] }));
      expect(within(await screen.findByTestId("character-row-npc-1")).getByText("Uvogin")).toBeInTheDocument();
    });

    it("keeps the cards across a reconnection full state", async () => {
      const ws = await boot();
      act(() => ws.emit("npc_cards", { cards: [card("npc-1", "Uvogin")] }));
      showNpc(ws);
      act(() =>
        ws.emit("match_full_state", {
          roundMode: "Race",
          bars: { seq: 2, prices: {}, order: [], characters: [{ characterId: "c1", carry: 0, bars: [] }, { characterId: "npc-1", carry: 0, bars: [] }] },
          ownQueue: [],
        }),
      );
      await openRoster();
      expect(within(await screen.findByTestId("character-row-npc-1")).getByText("Uvogin")).toBeInTheDocument();
    });

    it("does not put an NPC with a card on the list while the server does not show it in the bars", async () => {
      const ws = await boot();
      act(() => ws.emit("npc_cards", { cards: [card("npc-1", "Uvogin")] }));
      act(() => ws.emit("bars_updated", { seq: 1, prices: {}, order: [], characters: [{ characterId: "c1", carry: 0, bars: [] }] }));
      await openRoster();
      await screen.findByTestId("character-row-c1");
      expect(screen.queryByTestId("character-row-npc-1")).toBeNull();
    });

    it("the balloon and the history name an NPC by its card, or Desconhecido without one", async () => {
      const ws = await boot();
      act(() => ws.emit("npc_cards", { cards: [card("npc-1", "Uvogin")] }));
      showNpc(ws);
      await screen.findByTestId("map-stub");
      act(() => screen.getByTestId("report-viewport").click());
      act(() =>
        ws.emit("turn_opened", {
          turnId: "t1", actorId: "c1", actionId: "a1", actionType: "",
          action: { uuid: "a1", actorId: "c1", reactionKind: "", targetId: ["npc-1", "npc-2"], attack: {} },
        }),
      );
      const text = document.body.textContent ?? "";
      expect(text).toContain("Uvogin");
      expect(text).toContain("Desconhecido");
      expect(text).not.toMatch(/\?/);
    });
  });

  describe("Fase 7: o jogador é alvo", () => {
    const mapStub = () => screen.getByTestId("map-stub");
    const reactionGroup = () => screen.getByRole("group", { name: "Reagir — Gon" });
    const quick = (label: string) =>
      fireEvent.keyDown(within(reactionGroup()).getByRole("button", { name: `${label} — segure para configurar` }), { key: "Enter" });
    const hint = () => screen.queryByRole("button", { name: "Você é alvo — reaja no painel." });

    function boardWithBoth(ws: FakeWS) {
      act(() => ws.onopen?.());
      act(() =>
        ws.emit("map_full_state", {
          grid: mapApiFixture.grid, bg: null,
          pieces: [
            { pieceId: "piece-c1", slot: { kind: "square", col: 1, row: 1 }, characterId: "c1", visible: true, z: 0 },
            { pieceId: "piece-c2", slot: { kind: "square", col: 6, row: 1 }, characterId: "c2", visible: true, z: 0 },
          ],
          walls: [],
          visiblePolygons: [],
          fogMode: "explored",
        }),
      );
    }
    /** O Killua ataca o Gon: o jogador reage por ele. */
    function openAttackOnMe(ws: FakeWS) {
      act(() =>
        ws.emit("turn_opened", {
          turnId: "t1", actorId: "c2", actionId: "a1", actionType: "",
          action: { uuid: "a1", actorId: "c2", reactionKind: "", targetId: ["c1"], attack: {} },
        }),
      );
    }

    // Sem a peça à vista (aqui o mapa é um stub, sem enquadramento) e com a seção fora da tela, a dica é o único aviso.
    it("com a seção fora da tela, a dica no mapa avisa e abre a aba Ação", async () => {
      renderPlayerPage();
      const ws = await waitForSocket();
      boardWithBoth(ws);
      openAttackOnMe(ws);
      // A mesa abre com o painel fechado em tela estreita: abre a aba Ação pelo rail.
      await user.click(screen.getByRole("button", { name: /Ação/ }));

      // A aba Ação aberta já mostra a seção: sem dica.
      expect(reactionGroup()).toBeInTheDocument();
      expect(hint()).not.toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: /Ficha/ }));
      await screen.findByTestId("match-sheet");
      expect(hint()).toBeInTheDocument();
      act(() => hint()!.click());
      expect(reactionGroup()).toBeInTheDocument();
      expect(hint()).not.toBeInTheDocument();

      // Painel fechado (a ficha por cima do cartão) também esconde a seção.
      await user.click(screen.getByRole("button", { name: /Ficha/ }));
      expect(screen.getByTestId("match-panel")).toHaveAttribute("data-open", "false");
      act(() => hint()!.click());
      expect(screen.getByTestId("match-panel")).toHaveAttribute("data-open", "true");

      // Reagiu: não há mais o que avisar.
      quick("Esquivar");
      await user.click(screen.getByRole("button", { name: /Ficha/ }));
      expect(panelIsOpen()).toBe(false);
      expect(hint()).not.toBeInTheDocument();
    });

    // No empilhado o Histórico, a ficha ou o cartão podem cobrir a peça: a dica não depende dela.
    it.each([
      ["stacked", { width: 390, height: 844 }, true],
      ["side columns", { width: 1400, height: 900 }, false],
    ])("with the piece on the canvas and the section away, %s", async (_, size, shown) => {
      mockScreen(size);
      piecesOnScreen.current = true;
      renderPlayerPage();
      const ws = await waitForSocket();
      boardWithBoth(ws);
      openAttackOnMe(ws);
      await user.click(railButton(/Ficha/));
      await screen.findByTestId("match-sheet");
      expect(!!hint()).toBe(shown);
    });

    it("na escolha da casa da fuga o compositor some do mapa e o toque na peça não marca alvo", async () => {
      renderPlayerPage();
      const ws = await waitForSocket();
      boardWithBoth(ws);
      act(() => screen.getByTestId("select-actor-c2").click());
      expect(mapStub()).toHaveAttribute("data-target-piece-ids", JSON.stringify(["piece-c2"]));
      expect(mapStub().getAttribute("data-intent-preview")).not.toBe("");
      openAttackOnMe(ws);

      quick("Escapar");
      expect(screen.getByText("Toque na casa para onde Gon escapa.")).toBeInTheDocument();
      expect(mapStub()).toHaveAttribute("data-target-piece-ids", "");
      expect(mapStub()).toHaveAttribute("data-intent-preview", "");
      expect(mapStub()).toHaveAttribute("data-has-piece-select", "false");
      expect(mapStub()).toHaveAttribute("data-has-long-press", "false");
      // A dica da escolha vence a de "você é alvo" (o painel pode estar fechado).
      expect(hint()).not.toBeInTheDocument();

      act(() => screen.getByRole("button", { name: "Cancelar a escolha da casa da fuga" }).click());
      expect(mapStub()).toHaveAttribute("data-target-piece-ids", JSON.stringify(["piece-c2"]));
      expect(mapStub()).toHaveAttribute("data-has-piece-select", "true");
    });

    it("the sent escape square stays marked next to the draft, until the turn closes", async () => {
      renderPlayerPage();
      const ws = await waitForSocket();
      boardWithBoth(ws);
      act(() => screen.getByTestId("select-actor-c2").click());
      const draft = mapStub().getAttribute("data-intent-preview");
      openAttackOnMe(ws);

      quick("Escapar");
      expect(mapStub()).toHaveAttribute("data-ghosts", "[]");
      act(() => screen.getByTestId("empty-slot").click());
      expect(mapStub()).toHaveAttribute("data-ghosts", JSON.stringify([{ from: [1, 1, 0], to: [9, 9, 0] }]));
      expect(mapStub()).toHaveAttribute("data-intent-preview", draft);
      act(() => ws.emit("turn_closed", { turnId: "t1" }));
      expect(mapStub()).toHaveAttribute("data-ghosts", "[]");
    });
  });
  describe("the action panel", () => {
    // O jsdom não tem quadros: o cartão abre e fecha de uma vez (o movimento tem teste próprio, no template).
    let restoreMotion = () => {};
    beforeEach(() => {
      restoreMotion = mockReducedMotion(true);
    });
    afterEach(() => restoreMotion());
    const door = {
      id: "wall-1", p1: [0, 0], p2: [1, 0], wallType: "door", material: "wood",
      move: false, sense: "none", direction: "both", open: false, locked: false,
      hp: 7, maxHp: 10, resistance: 0, destroyed: false,
    };
    /** Gon em (1,1); Killua colado em (2,2), ou longe. */
    async function openBoard({ far = false } = {}) {
      renderPlayerPage();
      const ws = await waitForSocket();
      act(() => ws.onopen?.());
      act(() =>
        ws.emit("map_full_state", {
          grid: mapApiFixture.grid, bg: null,
          pieces: [
            { pieceId: "piece-c1", slot: { kind: "square", col: 1, row: 1 }, characterId: "c1", visible: true, z: 0 },
            { pieceId: "piece-c2", slot: { kind: "square", col: far ? 8 : 2, row: 2 }, characterId: "c2", visible: true, z: 0 },
          ],
          walls: [door], visiblePolygons: [], fogMode: "explored",
        }),
      );
      await screen.findByTestId("map-stub");
      await screen.findByLabelText("Compor ação");
      return ws;
    }
    /** jsdom mede tudo 0: palco de 600 px e conteúdo de 300 no cartão. */
    const mockCardLayout = () => {
      const spacer = screen.getByTestId("match-panel").children[0];
      vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (this: HTMLElement) {
        return this === spacer ? 600 : 300;
      });
      vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(350);
    };
    const tapPiece = (id: string) => act(() => screen.getByTestId(`select-actor-${id}`).click());
    const tapEmpty = () => act(() => emptySlot().click());
    const tapOutsideGrid = () => {
      act(() => screen.getByTestId("report-viewport").click());
      const canvas = screen.getByTestId("map-canvas");
      // 25 casas de 64 px: a grade acaba em 1600.
      fireEvent.pointerDown(canvas, { pointerId: 1, clientX: 1700, clientY: 10 });
      fireEvent.pointerUp(canvas, { pointerId: 1, clientX: 1700, clientY: 10 });
    };
    const mapHint = () =>
      screen
        .queryAllByText("Toque num espaço do mapa para escolher o destino.")
        .find((el) => !el.closest('[data-testid="match-panel"]'));
    const vida = () => screen.queryByRole("group", { name: "Vida" });

    it("sends from the round footer button and closes the card", async () => {
      const ws = await openBoard();
      tapPiece("c2");
      expect(panelIsOpen()).toBe(true);
      clickSend();
      expect(ws.sent("enqueue_action")).toEqual([{ actorId: "c1", targetId: ["c2"], attack: {} }]);
      expect(panelIsOpen()).toBe(false);
      expect(railButton("Ação")).toBeInTheDocument();
      expect(document.querySelector("[data-rail-bar]")).toBeNull();
    });

    it("sends once on a double tap", async () => {
      const ws = await openBoard();
      tapPiece("c2");
      passSendGuard();
      const button = sendButton();
      fireEvent.click(button);
      fireEvent.click(button);
      expect(ws.sent("enqueue_action")).toHaveLength(1);
    });

    it("a double tap on Enviar ação leaves the card closed; a later tap on Ação opens it", async () => {
      const ws = await openBoard();
      tapPiece("c2");
      clickSend();
      // No aparelho o 2º toque cai no item "Ação", que voltou ao lugar do botão.
      fireEvent.click(railButton("Ação"));
      expect(panelIsOpen()).toBe(false);
      expect(ws.sent("enqueue_action")).toHaveLength(1);

      passSendGuard();
      fireEvent.click(railButton("Ação"));
      expect(panelIsOpen()).toBe(true);
    });

    it("the second tap on the map right after a send neither opens the card nor edits the draft", async () => {
      const ws = await openBoard();
      tapPiece("c2");
      clickSend();
      act(() => ws.emit("action_enqueued", { actionId: "action-1" }));
      // Metade do botão redondo fica sobre o mapa: sem ele, o 2º toque cai no tabuleiro.
      tapEmpty();
      tapPiece("c2");
      fireEvent.contextMenu(screen.getByTestId("select-actor-c2"));
      act(() => screen.getByTestId("wall-wall-1").click());
      fireEvent.contextMenu(screen.getByTestId("wall-wall-1"));
      expect(panelIsOpen()).toBe(false);
      expect(storedDraft()).toBeNull();

      passSendGuard();
      tapEmpty();
      expect(panelIsOpen()).toBe(true);
      expect(storedDraft()).toMatchObject({ moveMode: "manual", to: [9, 9, 0] });
    });

    it("the escape-square pick is never held after a send", async () => {
      const ws = await openBoard();
      act(() =>
        ws.emit("turn_opened", {
          turnId: "t1", actorId: "c2", actionId: "a1", actionType: "",
          action: { uuid: "a1", actorId: "c2", reactionKind: "", targetId: ["c1"], attack: {} },
        }),
      );
      tapPiece("c2");
      fireEvent.keyDown(
        within(screen.getByRole("group", { name: "Reagir — Gon" })).getByRole("button", {
          name: "Escapar — segure para configurar",
        }),
        { key: "Enter" },
      );
      clickSend();
      expect(screen.getByText("Toque na casa para onde Gon escapa.")).toBeInTheDocument();
      tapEmpty();
      expect(screen.queryByText("Toque na casa para onde Gon escapa.")).not.toBeInTheDocument();
    });

    it("Ficha still opens right after a send", async () => {
      await openBoard();
      tapPiece("c2");
      clickSend();
      fireEvent.click(railButton("Ficha"));
      expect(screen.getByTestId("match-sheet-zone")).toHaveAttribute("data-open", "true");
    });

    it("a double tap on Ação never sends: the round button waits a moment", async () => {
      const ws = await openBoard();
      tapPiece("c2");
      act(() => railButton("Ficha").click());
      expect(panelIsOpen()).toBe(false);

      fireEvent.click(railButton("Ação"));
      fireEvent.click(sendButton());
      expect(ws.sent("enqueue_action")).toHaveLength(0);
      expect(panelIsOpen()).toBe(true);

      clickSend();
      expect(ws.sent("enqueue_action")).toHaveLength(1);
    });

    it("keeps the panel open after sending with side columns", async () => {
      mockScreen({ width: 1400, height: 900 });
      const ws = await openBoard();
      const foot = () => within(screen.getByTestId("match-panel")).getByRole("button", { name: "Enviar ação" });
      expect(foot()).toBeDisabled();
      tapPiece("c2");
      expect(foot()).not.toBeDisabled();
      const button = foot();
      fireEvent.click(button);
      fireEvent.click(button);
      expect(ws.sent("enqueue_action")).toEqual([{ actorId: "c1", targetId: ["c2"], attack: {} }]);
      expect(panelIsOpen()).toBe(true);
      expect(foot()).toBeDisabled();
      expect(document.querySelector("[data-rail-bar]")).toBeNull();
    });

    it("explains why the foot button is unavailable with side columns", async () => {
      mockScreen({ width: 1400, height: 900 });
      const ws = await openBoard();
      tapPiece("c2");
      act(() => ws.onclose?.({ code: 1000 } as CloseEvent));
      await waitFor(() => expect(sendButton()).toHaveAttribute("aria-disabled", "true"));
      expect(sendButton()).not.toBeDisabled();
    });

    it("tapping an empty slot with the card open sets the destination without closing it", async () => {
      await openBoard();
      tapPiece("c2");
      act(() => composerToggle(/Mover/).click());
      passSendGuard();
      tapEmpty();
      expect(panelIsOpen()).toBe(true);
      expect(storedDraft().to).toEqual([9, 9, 0]);
      // Já com destino e o cartão aberto: o toque numa casa nova só troca o destino.
      act(() => screen.getByTestId("empty-slot").click());
      expect(panelIsOpen()).toBe(true);
      expect(storedDraft()).toMatchObject({ moveMode: "manual", to: [9, 9, 0] });
    });

    it("tapping an empty square with the card closed picks the destination and opens the card", async () => {
      await openBoard();
      tapEmpty();
      expect(panelIsOpen()).toBe(true);
      expect(storedDraft()).toMatchObject({ moveMode: "manual", to: [9, 9, 0] });
    });

    it("tapping an empty square with side columns still picks the destination", async () => {
      mockScreen({ width: 1400, height: 900 });
      await openBoard();
      tapEmpty();
      expect(panelIsOpen()).toBe(true);
      expect(storedDraft()).toMatchObject({ moveMode: "manual", to: [9, 9, 0] });
      act(() => composerToggle(/Mover/).click());
      act(() => composerToggle(/Mover/).click());
      expect(panelIsOpen()).toBe(true);
      expect(mapHint()).toBeUndefined();
    });

    it("tapping the map outside the grid closes the card", async () => {
      await openBoard();
      tapPiece("c2");
      tapOutsideGrid();
      expect(panelIsOpen()).toBe(false);
      expect(storedDraft()?.act).toEqual({ targets: ["c2"] });
    });

    it("Mover closes the card and shows the destination hint; the square picked reopens it", async () => {
      await openBoard();
      act(() => railButton("Ação").click());
      expect(mapHint()).toBeUndefined();
      act(() => composerToggle(/Mover/).click());
      expect(panelIsOpen()).toBe(false);
      expect(mapHint()).toBeInTheDocument();

      passSendGuard();
      tapEmpty();
      expect(panelIsOpen()).toBe(true);
      expect(storedDraft().to).toEqual([9, 9, 0]);
      expect(mapHint()).toBeUndefined();
    });

    it("the second tap of a double tap on Mover picks no destination", async () => {
      await openBoard();
      act(() => railButton("Ação").click());
      act(() => composerToggle(/Mover/).click());
      tapEmpty();
      expect(panelIsOpen()).toBe(false);
      expect(storedDraft().to).toBeUndefined();
      expect(mapHint()).toBeInTheDocument();

      passSendGuard();
      tapEmpty();
      expect(panelIsOpen()).toBe(true);
      expect(storedDraft().to).toEqual([9, 9, 0]);
    });

    it("the reaction hint does not reopen the card right after a send", async () => {
      const ws = await openBoard();
      tapPiece("c2");
      act(() =>
        ws.emit("turn_opened", {
          turnId: "t1", actorId: "c2", actionId: "a1", actionType: "",
          action: { uuid: "a1", actorId: "c2", reactionKind: "", targetId: ["c1"], attack: {} },
        }),
      );
      clickSend();
      const hint = screen.getByRole("button", { name: "Você é alvo — reaja no painel." });
      fireEvent.click(hint);
      expect(panelIsOpen()).toBe(false);
      passSendGuard();
      fireEvent.click(hint);
      expect(panelIsOpen()).toBe(true);
    });

    it("shrinking from widescreen with the sheet and the panel open keeps only the sheet", async () => {
      const screenMock = mockScreen({ width: 1920, height: 1080 });
      await openBoard();
      act(() => railButton("Ficha").click());
      expect(panelIsOpen()).toBe(true);
      screenMock.resize({ width: 390, height: 844 });
      expect(screen.getByTestId("match-sheet-zone")).toHaveAttribute("data-open", "true");
      expect(panelIsOpen()).toBe(false);
      expect(screen.queryByRole("button", { name: "Enviar ação" })).toBeNull();
    });

    it("picks the awaited destination even with the card reopened", async () => {
      await openBoard();
      act(() => railButton("Ação").click());
      act(() => composerToggle(/Mover/).click());
      passSendGuard();
      act(() => railButton("Ação").click());
      tapEmpty();
      expect(storedDraft().to).toEqual([9, 9, 0]);
      expect(panelIsOpen()).toBe(true);
    });

    it("Mover with a far target keeps the card open (the approach already has a destination)", async () => {
      await openBoard({ far: true });
      tapPiece("c2");
      act(() => composerToggle(/Mover/).click());
      expect(storedDraft().moveMode).toBe("stay");
      act(() => composerToggle(/Mover/).click());
      expect(storedDraft().moveMode).toBe("approach");
      expect(panelIsOpen()).toBe(true);
    });

    it("the escape-square pick owns the tap and does not close the card", async () => {
      const ws = await openBoard();
      act(() =>
        ws.emit("turn_opened", {
          turnId: "t1", actorId: "c2", actionId: "a1", actionType: "",
          action: { uuid: "a1", actorId: "c2", reactionKind: "", targetId: ["c1"], attack: {} },
        }),
      );
      act(() => railButton("Ação").click());
      fireEvent.keyDown(
        within(screen.getByRole("group", { name: "Reagir — Gon" })).getByRole("button", {
          name: "Escapar — segure para configurar",
        }),
        { key: "Enter" },
      );
      tapOutsideGrid();
      expect(panelIsOpen()).toBe(true);
      expect(screen.getByText("Toque na casa para onde Gon escapa.")).toBeInTheDocument();
      tapEmpty();
      expect(panelIsOpen()).toBe(true);
      expect(storedDraft()).toBeNull();
      expect(screen.queryByText("Toque na casa para onde Gon escapa.")).not.toBeInTheDocument();
    });

    it("keeps the draft when the card closes", async () => {
      await openBoard();
      tapPiece("c2");
      act(() => railButton("Ficha").click());
      act(() => railButton("Ação").click());
      expect(within(screen.getByLabelText("Alvos")).getByText("Killua")).toBeInTheDocument();
      expect(headNick("Killua")).toBeInTheDocument();
    });

    it("shows you with your own bars, and the target without bars", async () => {
      await openBoard();
      act(() => railButton("Ação").click());
      expect(headNick("Gon")).toBeInTheDocument();
      expect(screen.getByText("você")).toBeInTheDocument();
      expect(vida()).toHaveTextContent("18/20");
      expect(screen.getByRole("group", { name: "Stamina" })).toBeInTheDocument();

      tapPiece("c2");
      expect(headNick("Killua")).toBeInTheDocument();
      expect(screen.getByText("alvo")).toBeInTheDocument();
      expect(screen.queryByText("você")).toBeNull();
      expect(vida()).toBeNull();
      expect(screen.queryByRole("group", { name: "Stamina" })).toBeNull();
    });

    it("tapping your own piece shows the você tag with bars", async () => {
      await openBoard();
      tapPiece("c1");
      expect(storedDraft()?.act?.targets).toEqual(["c1"]);
      expect(headNick("Gon")).toBeInTheDocument();
      expect(screen.getByText("você")).toBeInTheDocument();
      expect(vida()).toHaveTextContent("18/20");
    });

    it("shows a wall's name and life in the circle", async () => {
      await openBoard();
      act(() => screen.getByTestId("wall-wall-1").click());
      expect(headNick("Porta de madeira")).toBeInTheDocument();
      expect(screen.getByText("alvo")).toBeInTheDocument();
      expect(vida()).toHaveTextContent("7/10");
      expect(screen.queryByRole("group", { name: "Stamina" })).toBeNull();
    });

    it("a target that leaves hands the circle to the first target, then back to you", async () => {
      await openBoard();
      tapPiece("c2");
      fireEvent.contextMenu(screen.getByTestId("wall-wall-1"));
      expect(headNick("Porta de madeira")).toBeInTheDocument();
      act(() => screen.getByRole("button", { name: "Ver Killua" }).click());
      expect(headNick("Killua")).toBeInTheDocument();
      // Trocar o círculo não muda a ação.
      expect(storedDraft().act.targets).toEqual(["c2", "wall-1"]);

      act(() => screen.getByRole("button", { name: "Remover Killua" }).click());
      expect(headNick("Porta de madeira")).toBeInTheDocument();
      act(() => screen.getByRole("button", { name: "Remover Porta de madeira" }).click());
      expect(headNick("Gon")).toBeInTheDocument();
      expect(screen.getByText("você")).toBeInTheDocument();
    });

    it("has no Agir por with a single character", async () => {
      await openBoard();
      act(() => railButton("Ação").click());
      expect(headNick("Gon")).toBeInTheDocument();
      expect(screen.queryByText("Agir por")).toBeNull();
    });

    it("switches the actor from the Agir por pills with two characters", async () => {
      server.use(
        http.get(`${baseUrl}/matches/:id/participants`, () =>
          HttpResponse.json({
            participants: [
              ...participantsFixture,
              { ...participantsFixture[0], uuid: "participant-2", characterSheet: { ...participantsFixture[0].characterSheet, uuid: "c9", nickName: "Leorio" } },
            ],
          }),
        ),
      );
      await openBoard();
      act(() => railButton("Ação").click());
      const pills = within(await screen.findByRole("region", { name: "Agir por" }));
      expect(pills.getByRole("button", { name: "Gon" })).toHaveAttribute("aria-pressed", "true");
      act(() => pills.getByRole("button", { name: "Leorio" }).click());
      expect(pills.getByRole("button", { name: "Leorio" })).toHaveAttribute("aria-pressed", "true");
      expect(headNick("Leorio")).toBeInTheDocument();
      // Um dos seus sempre age: tocar no escolhido não o solta.
      act(() => pills.getByRole("button", { name: "Leorio" }).click());
      expect(headNick("Leorio")).toBeInTheDocument();
      expect(screen.queryByRole("combobox", { name: "Personagem" })).toBeNull();
    });

    it("has Ficha, Ação and Inventário in the footer, Inventário disabled", async () => {
      await openBoard();
      const labels = () =>
        within(document.querySelector("nav")!).getAllByRole("button").map((b) => b.textContent);
      expect(labels()).toEqual(["📜Ficha", "⚔Ação", "Inventárioem breve"]);
      expect(railButton(/Inventário/)).toBeDisabled();
    });

    it("keeps Ação and Ficha in the side rail", async () => {
      mockScreen({ width: 1400, height: 900 });
      await openBoard();
      const labels = within(document.querySelector("nav")!).getAllByRole("button").map((b) => b.textContent);
      expect(labels).toEqual(["⚔Ação", "📜Ficha"]);
    });

    it("without a character the Ação item stays a plain item", async () => {
      server.use(http.get(`${baseUrl}/matches/:id/participants`, () => HttpResponse.json({ participants: [] })));
      renderPlayerPage();
      const ws = await waitForSocket();
      act(() => ws.onopen?.());
      act(() => railButton("Ação").click());
      expect(panelIsOpen()).toBe(true);
      expect(screen.getByText("Você não tem personagem nesta partida.")).toBeInTheDocument();
      expect(railButton("Ação")).toHaveAttribute("aria-pressed", "true");
      expect(screen.queryByRole("button", { name: "Enviar ação" })).toBeNull();
      expect(screen.queryByRole("button", { name: /Inventário/ })).toBeNull();
      // O painel comum continua com o véu que o fecha.
      act(() => screen.getByTestId("panel-scrim").click());
      expect(panelIsOpen()).toBe(false);
    });

    it("has no scrim behind the card and frames the map above it", async () => {
      await openBoard();
      mockCardLayout();
      expect(screen.getByTestId("map-stub")).toHaveAttribute("data-fit-inset-bottom", "0");
      act(() => railButton("Ação").click());
      expect(screen.queryByTestId("panel-scrim")).toBeNull();
      expect(screen.getByTestId("map-stub")).toHaveAttribute("data-fit-inset-bottom", String(300 + headOverhang(350)));
    });

    it("dragging the card down to the footer closes it, keeps the draft and holds the next tap", async () => {
      await openBoard();
      mockCardLayout();
      act(() => railButton("Ação").click());
      tapPiece("c2");
      const draft = storedDraft();
      const zone = screen.getByTestId("match-panel");
      fireEvent.pointerDown(zone.children[1]);
      zone.scrollTop = 40;
      fireEvent.scroll(zone);
      await waitFor(() => expect(panelIsOpen()).toBe(false));
      // O dedo que arrastou ainda está na tela: por 400 ms nada reabre.
      act(() => railButton("Ação").click());
      expect(panelIsOpen()).toBe(false);
      expect(storedDraft()).toEqual(draft);
      passSendGuard();
      act(() => railButton("Ação").click());
      expect(panelIsOpen()).toBe(true);
    });

    describe("while a card dragged down still slides", () => {
      /** Abre o cartão com movimento e o arrasta abaixo do mínimo: a descida começa e fica no meio (o relógio parado). */
      async function dragCardDown() {
        restoreMotion();
        restoreMotion = mockReducedMotion(false);
        const ws = await openBoard();
        mockCardLayout();
        tapPiece("c2");
        // A subida acaba (o relógio só anda quando o teste manda).
        for (let i = 0; i < 30; i++) {
          clock.advance(16);
          await act(() => new Promise((r) => setTimeout(r, 17)));
        }
        const zone = screen.getByTestId("match-panel");
        expect(zone.scrollTop).toBeGreaterThan(96);
        fireEvent.pointerDown(zone.children[1]);
        zone.scrollTop = 80;
        fireEvent.scroll(zone);
        await act(() => new Promise((r) => setTimeout(r, 40)));
        // Descendo: o cartão ainda à vista, e o botão redondo no lugar do item Ação.
        expect(zone.scrollTop).toBeGreaterThan(0);
        expect(sendButton()).toBeInTheDocument();
        return { ws, zone };
      }

      it("a tap on Enviar ação mid-descent sends nothing", async () => {
        const { ws } = await dragCardDown();
        passSendGuard();
        act(() => sendButton().click());
        expect(ws.sent("enqueue_action")).toHaveLength(0);
      });

      it("a map tap mid-descent leaves the draft alone", async () => {
        await dragCardDown();
        const draft = storedDraft();
        tapEmpty();
        expect(storedDraft()).toEqual(draft);
      });

      it("a map tap after the guard reopens the card mid-descent", async () => {
        const { zone } = await dragCardDown();
        passSendGuard();
        tapEmpty();
        expect(panelIsOpen()).toBe(true);
        expect(storedDraft()).toMatchObject({ moveMode: "manual", to: [9, 9, 0] });
        const low = zone.scrollTop;
        for (let i = 0; i < 40; i++) {
          clock.advance(16);
          await act(() => new Promise((r) => setTimeout(r, 17)));
        }
        // Sobe dali, e fica aberto.
        expect(zone.scrollTop).toBeGreaterThan(low);
        expect(panelIsOpen()).toBe(true);
      });
    });

    it("gives the focus to the Ação item when the card collapses with the focus inside", async () => {
      await openBoard();
      mockCardLayout();
      act(() => railButton("Ação").click());
      const zone = screen.getByTestId("match-panel");
      composerToggle(/Atacar/).focus();
      fireEvent.pointerDown(zone.children[1]);
      zone.scrollTop = 40;
      fireEvent.scroll(zone);
      await waitFor(() => expect(panelIsOpen()).toBe(false));
      expect(railButton("Ação")).toHaveFocus();
    });

    it("drops the status tags of a target that left sight, even if the reducer still holds the list", async () => {
      const ws = await openBoard();
      const barsOf = (seq: number, ids: string[]) =>
        act(() => ws.emit("bars_updated", { seq, prices: {}, order: [], characters: ids.map((characterId) => ({ characterId, carry: 0, bars: [] })) }));
      barsOf(1, ["c1", "c2"]);
      tapPiece("c2");
      act(() =>
        ws.emit("status_effects_updated", {
          characterId: "c2",
          statusEffects: [{ id: "s1", kind: "prone", params: {}, appliedAt: "2026-06-01T00:00:00Z" }],
        }),
      );
      const panel = screen.getByTestId("match-panel");
      expect(await within(panel).findByText("Caído")).toBeInTheDocument();
      barsOf(2, ["c1"]);
      await waitFor(() => expect(within(panel).queryByText("Caído")).not.toBeInTheDocument());
    });

    describe("F5: lock and partial block by status", () => {
      const effect = (kind: string, id = kind, params: Record<string, unknown> = {}) => ({
        id, kind, params, appliedAt: "2026-06-01T00:00:00Z",
      });
      const setStatuses = (ws: FakeWS, statusEffects: unknown[], characterId = "c1") =>
        act(() => ws.emit("status_effects_updated", { characterId, statusEffects }));
      const balloon = () => screen.queryByTestId("lock-balloon");
      const STUNNED_REASON = "Você está atordoado e não pode agir nem reagir enquanto durar.";
      const PRESO = "Você está preso e não pode se deslocar.";
      const PARALISADO_ATACAR = "Você está paralisado e não pode atacar.";
      const PARALISADO_MOVER = "Você está paralisado e não pode se mover.";

      it("a stunned actor: the Ação item gets the lock and aria-disabled, and tapping shows the reason instead of the panel", async () => {
        const ws = await openBoard();
        expect(within(railButton("Ação")).queryByTestId("rail-lock")).toBeNull();
        setStatuses(ws, [effect("stunned", "s1", { points: 6 })]);
        expect(railButton("Ação")).toHaveAttribute("aria-disabled", "true");
        expect(within(railButton("Ação")).getByTestId("rail-lock")).toBeInTheDocument();

        act(() => railButton("Ação").click());
        expect(panelIsOpen()).toBe(false);
        expect(within(balloon()!).getByRole("status")).toHaveTextContent(STUNNED_REASON);
        expect(within(balloon()!).getByText("Atordoado")).toBeInTheDocument();
      });

      it("the balloon closes on the X, on a tap outside, on Escape, and a second tap on the item toggles it", async () => {
        const ws = await openBoard();
        setStatuses(ws, [effect("stunned")]);
        act(() => railButton("Ação").click());
        fireEvent.click(within(balloon()!).getByRole("button", { name: "Fechar aviso" }));
        expect(balloon()).toBeNull();

        act(() => railButton("Ação").click());
        expect(balloon()).not.toBeNull();
        fireEvent.pointerDown(document.body);
        expect(balloon()).toBeNull();

        act(() => railButton("Ação").click());
        fireEvent.keyDown(document, { key: "Escape" });
        expect(balloon()).toBeNull();

        // O toque no item (pointerdown + click) alterna: abre e fecha.
        for (const open of [true, false]) {
          fireEvent.pointerDown(railButton("Ação"));
          act(() => railButton("Ação").click());
          expect(balloon() !== null).toBe(open);
        }
        expect(panelIsOpen()).toBe(false);
      });

      it("a tap on the map that would compose an action opens the balloon, not the panel, and leaves the draft alone", async () => {
        const ws = await openBoard();
        setStatuses(ws, [effect("stunned")]);
        tapPiece("c2");
        expect(balloon()).not.toBeNull();
        expect(panelIsOpen()).toBe(false);
        expect(storedDraft()).toBeNull();
        fireEvent.click(within(balloon()!).getByRole("button", { name: "Fechar aviso" }));
        tapEmpty();
        expect(balloon()).not.toBeNull();
        expect(panelIsOpen()).toBe(false);
        expect(storedDraft()).toBeNull();
      });

      // O mapa reconhece o toque no pointerup; a trava desliga num setTimeout(0) depois do click do mesmo gesto.
      const gestureEnds = async () => {
        fireEvent.pointerUp(window);
        fireEvent.click(window);
        await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
      };

      it("the tap outside that closes the balloon does not reopen it on the map; the next tap does", async () => {
        const ws = await openBoard();
        setStatuses(ws, [effect("stunned")]);
        act(() => railButton("Ação").click());
        expect(balloon()).not.toBeNull();
        // Um gesto só: pointerdown fora (no mapa) fecha, e o toque no slot vazio que ele vira não reabre.
        fireEvent.pointerDown(emptySlot());
        expect(balloon()).toBeNull();
        tapEmpty();
        expect(balloon()).toBeNull();
        await gestureEnds();
        expect(balloon()).toBeNull();
        expect(panelIsOpen()).toBe(false);
        expect(storedDraft()).toBeNull();
        // O toque seguinte no mapa volta ao normal: reabre o motivo.
        fireEvent.pointerDown(emptySlot());
        tapEmpty();
        expect(balloon()).not.toBeNull();
        expect(panelIsOpen()).toBe(false);
      });

      it("the tap outside that closes the balloon does not reopen it from a piece either", async () => {
        const ws = await openBoard();
        setStatuses(ws, [effect("stunned")]);
        act(() => railButton("Ação").click());
        fireEvent.pointerDown(screen.getByTestId("select-actor-c2"));
        tapPiece("c2");
        expect(balloon()).toBeNull();
        await gestureEnds();
        tapPiece("c2");
        expect(balloon()).not.toBeNull();
      });

      it("the tap outside that closes the balloon does not reopen it from the reaction hint clicked in the same gesture", async () => {
        const ws = await openBoard();
        setStatuses(ws, [effect("stunned")]);
        act(() =>
          ws.emit("turn_opened", {
            turnId: "t1", actorId: "c2", actionId: "a1", actionType: "",
            action: { uuid: "a1", actorId: "c2", reactionKind: "", targetId: ["c1"], attack: {} },
          }),
        );
        const hint = screen.getByRole("button", { name: "Você é alvo — reaja no painel." });
        act(() => railButton("Ação").click());
        expect(balloon()).not.toBeNull();
        // Um gesto só, na ordem do Android: pointerdown fora fecha, pointerup, e o click no aviso de reação chega depois.
        fireEvent.pointerDown(hint);
        expect(balloon()).toBeNull();
        fireEvent.pointerUp(hint);
        await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
        fireEvent.click(hint);
        expect(balloon()).toBeNull();
        await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
        expect(balloon()).toBeNull();
        expect(panelIsOpen()).toBe(false);
        // O toque seguinte no aviso volta ao normal: reabre o motivo.
        fireEvent.pointerDown(hint);
        fireEvent.click(hint);
        expect(balloon()).not.toBeNull();
        expect(panelIsOpen()).toBe(false);
      });

      it("closing on the X does not swallow the next tap on the map", async () => {
        const ws = await openBoard();
        setStatuses(ws, [effect("stunned")]);
        act(() => railButton("Ação").click());
        const x = within(balloon()!).getByRole("button", { name: "Fechar aviso" });
        fireEvent.pointerDown(x);
        fireEvent.click(x);
        expect(balloon()).toBeNull();
        tapEmpty();
        expect(balloon()).not.toBeNull();
      });

      it("a cancelled gesture also ends the swallow", async () => {
        const ws = await openBoard();
        setStatuses(ws, [effect("stunned")]);
        act(() => railButton("Ação").click());
        fireEvent.pointerDown(document.body);
        expect(balloon()).toBeNull();
        fireEvent.pointerCancel(window);
        await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
        tapEmpty();
        expect(balloon()).not.toBeNull();
      });

      it("opening and closing the balloon does not re-render the panel content", async () => {
        const ws = await openBoard();
        setStatuses(ws, [effect("stunned")]);
        const frame = contentRenders.frame;
        act(() => railButton("Ação").click());
        expect(balloon()).not.toBeNull();
        fireEvent.click(within(balloon()!).getByRole("button", { name: "Fechar aviso" }));
        expect(balloon()).toBeNull();
        expect(contentRenders.frame).toBe(frame);
      });

      it("a dead actor gets the lock with its own reason", async () => {
        const ws = await openBoard();
        setStatuses(ws, [effect("dead")]);
        act(() => railButton("Ação").click());
        expect(within(balloon()!).getByRole("status")).toHaveTextContent("Você está morto e não pode agir nem reagir.");
      });

      it("when the status leaves the lock and the balloon go away, and the panel opens again", async () => {
        const ws = await openBoard();
        setStatuses(ws, [effect("stunned")]);
        act(() => railButton("Ação").click());
        expect(balloon()).not.toBeNull();
        setStatuses(ws, []);
        expect(balloon()).toBeNull();
        expect(railButton("Ação")).not.toHaveAttribute("aria-disabled");
        expect(within(railButton("Ação")).queryByTestId("rail-lock")).toBeNull();
        act(() => railButton("Ação").click());
        expect(panelIsOpen()).toBe(true);
        // Voltar a travar não reabre o balão sozinho.
        act(() => sendButton().click());
        setStatuses(ws, [effect("stunned", "s2")]);
        expect(balloon()).toBeNull();
      });

      it("a status of another character does not lock the acting one", async () => {
        const ws = await openBoard();
        setStatuses(ws, [effect("stunned")], "c2");
        expect(railButton("Ação")).not.toHaveAttribute("aria-disabled");
        tapPiece("c2");
        expect(panelIsOpen()).toBe(true);
        expect(balloon()).toBeNull();
      });

      it("the lock arriving with the panel open closes it and keeps the draft", async () => {
        const ws = await openBoard();
        tapPiece("c2");
        expect(panelIsOpen()).toBe(true);
        const draft = storedDraft();
        expect(draft).toMatchObject({ act: { targets: ["c2"] } });
        setStatuses(ws, [effect("stunned")]);
        expect(panelIsOpen()).toBe(false);
        expect(storedDraft()).toEqual(draft);
        expect(railButton("Ação")).toHaveAttribute("aria-disabled", "true");
      });

      it("the send button turns grey, and does not send, while the card still goes down after the lock arrived", async () => {
        const ws = await openBoard();
        tapPiece("c2");
        expect(sendButton()).toHaveAttribute("aria-disabled", "false");
        // O cartão ainda aparece descendo: o botão redondo segue no lugar do item.
        cardDescending.current = true;
        setStatuses(ws, [effect("stunned")]);
        expect(sendButton()).toHaveAttribute("aria-disabled", "true");
        passSendGuard();
        act(() => sendButton().click());
        expect(ws.sent("enqueue_action")).toEqual([]);
      });

      it("Preso: the panel opens, Mover is greyed with the reason below and Atacar stays free", async () => {
        const ws = await openBoard();
        setStatuses(ws, [effect("restrained")]);
        expect(railButton("Ação")).not.toHaveAttribute("aria-disabled");
        act(() => railButton("Ação").click());
        expect(panelIsOpen()).toBe(true);
        expect(composerToggle(/Mover/)).toHaveAttribute("aria-disabled", "true");
        expect(composerToggle(/Mover/)).toHaveAccessibleDescription(PRESO);
        expect(composerToggle(/Atacar/)).not.toHaveAttribute("aria-disabled");
        expect(screen.getByTestId("composer-status-hint")).toHaveTextContent(PRESO);
        fireEvent.click(composerToggle(/Mover/));
        expect(storedDraft()).toBeNull();
      });

      it("Paralisado greys out no button: Atacar and Mover stay free and the reason shows below", async () => {
        const ws = await openBoard();
        setStatuses(ws, [effect("paralyzed", "p1", { domains: ["attack", "defense"] })]);
        act(() => railButton("Ação").click());
        expect(composerToggle(/Atacar/)).not.toHaveAttribute("aria-disabled");
        expect(composerToggle(/Mover/)).not.toHaveAttribute("aria-disabled");
        expect(screen.getByTestId("composer-status-hint")).toHaveTextContent(PARALISADO_ATACAR);

        setStatuses(ws, [effect("paralyzed", "p1", { domains: ["movement"] })]);
        expect(composerToggle(/Mover/)).not.toHaveAttribute("aria-disabled");
        expect(composerToggle(/Atacar/)).not.toHaveAttribute("aria-disabled");
        expect(screen.getByTestId("composer-status-hint")).toHaveTextContent(PARALISADO_MOVER);
      });

      it("Paralisado in movement: an empty square still composes a destination, but the send is held", async () => {
        const ws = await openBoard();
        setStatuses(ws, [effect("paralyzed", "p1", { domains: ["movement"] })]);
        tapEmpty();
        expect(storedDraft()).toMatchObject({ moveMode: "manual", to: [9, 9, 0] });
        expect(sendButton()).toHaveAttribute("aria-disabled", "true");
        passSendGuard();
        act(() => sendButton().click());
        expect(ws.sent("enqueue_action")).toEqual([]);
        // saindo a paralisia o mesmo rascunho envia
        setStatuses(ws, []);
        expect(sendButton()).not.toHaveAttribute("aria-disabled", "true");
      });

      it("Paralisado in attack: a far target still queues the approach (no reset) and the send is held", async () => {
        const ws = await openBoard({ far: true });
        setStatuses(ws, [effect("paralyzed", "p1", { domains: ["attack"] })]);
        tapPiece("c2");
        await waitFor(() => expect(storedDraft()).toMatchObject({ moveMode: "approach", act: { targets: ["c2"] } }));
        expect(sendButton()).toHaveAttribute("aria-disabled", "true");
      });

      it("Preso with Mover already on: tapping Mover turns it off and the send goes back to depending on the rest", async () => {
        const ws = await openBoard();
        tapEmpty();
        expect(storedDraft()).toMatchObject({ moveMode: "manual", to: [9, 9, 0] });
        setStatuses(ws, [effect("restrained")]);
        expect(composerToggle(/Mover/)).toHaveAttribute("aria-pressed", "true");
        expect(sendButton()).toHaveAttribute("aria-disabled", "true");
        fireEvent.click(composerToggle(/Mover/));
        expect(composerToggle(/Mover/)).toHaveAttribute("aria-pressed", "false");
        expect(composerToggle(/Mover/)).toHaveAttribute("aria-disabled", "true");
        fireEvent.click(composerToggle(/Mover/));
        expect(composerToggle(/Mover/)).toHaveAttribute("aria-pressed", "false");
      });

      it("an empty square does not compose a move while Mover is blocked (the panel still opens to show why)", async () => {
        const ws = await openBoard();
        setStatuses(ws, [effect("restrained")]);
        tapEmpty();
        expect(storedDraft()).toBeNull();
        expect(panelIsOpen()).toBe(true);
        expect(screen.getByTestId("composer-status-hint")).toHaveTextContent(PRESO);
      });

      it("a far target does not queue an approach while Mover is blocked: the attack stays where the actor is", async () => {
        const ws = await openBoard({ far: true });
        setStatuses(ws, [effect("restrained")]);
        tapPiece("c2");
        await waitFor(() => expect(storedDraft()).toMatchObject({ moveMode: "stay", act: { targets: ["c2"] } }));
        passSendGuard();
        act(() => sendButton().click());
        expect(ws.sent("enqueue_action")).toEqual([{ actorId: "c1", targetId: ["c2"], attack: {} }]);
      });

      it("a draft that already holds the blocked move does not send", async () => {
        const ws = await openBoard();
        tapEmpty();
        expect(storedDraft()).toMatchObject({ moveMode: "manual", to: [9, 9, 0] });
        setStatuses(ws, [effect("restrained")]);
        expect(panelIsOpen()).toBe(true);
        expect(sendButton()).toHaveAttribute("aria-disabled", "true");
        passSendGuard();
        act(() => sendButton().click());
        expect(ws.sent("enqueue_action")).toEqual([]);
      });
    });
  });

  describe("F5: status notices on the stage stack", () => {
    const effect = (kind: string, id = kind, extra: Record<string, unknown> = {}) => ({
      id, kind, params: {}, appliedAt: "2026-06-01T00:00:00Z", ...extra,
    });
    const update = (ws: FakeWS, characterId: string, statusEffects: unknown[]) =>
      act(() => ws.emit("status_effects_updated", { characterId, statusEffects }));
    const fullState = (ws: FakeWS, statusEffects: Record<string, unknown[]> = {}) =>
      act(() =>
        ws.emit("match_full_state", {
          roundMode: "Race", bars: { seq: 1, prices: {}, characters: [], order: [] }, ownQueue: [], statusEffects,
        }),
      );
    /** Sobe a mesa, espera os participantes e liga o relógio falso só depois (a rede de teste usa timers de verdade). */
    async function boot() {
      const { queryClient } = renderPlayerPage();
      const ws = await waitForSocket();
      act(() => ws.onopen?.());
      fullState(ws);
      await waitFor(() => expect(screen.getAllByText("Gon").length).toBeGreaterThan(0));
      // O full state invalida o Histórico: sem esperar a rebusca, ela pode responder depois da foto dos renders.
      await waitFor(() => expect(queryClient.isFetching()).toBe(0));
      // Date também: o aviso desconta o tempo corrido ao ser segurado.
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"], now: Date.now() });
      return ws;
    }
    // O texto do aviso é quebrado em <b>: acha-se pelo papel e pelo texto corrido.
    const stackNotice = (text: RegExp) =>
      screen.queryAllByRole("status").find((el) => text.test(el.textContent ?? "")) ?? null;
    afterEach(() => vi.useRealTimers());

    it("shows a notice with the status tag, and it goes away by itself after 10 s", async () => {
      const ws = await boot();
      update(ws, "c1", [effect("prone")]);
      const notice = stackNotice(/Você caiu/)!;
      expect(notice).toBeInTheDocument();
      expect(within(notice).getByText("Caído")).toBeInTheDocument();
      act(() => { vi.advanceTimersByTime(9_999); });
      expect(stackNotice(/Você caiu/)).toBeInTheDocument();
      act(() => { vi.advanceTimersByTime(1); });
      expect(stackNotice(/Você caiu/)).not.toBeInTheDocument();
    });

    it("a notice appearing and expiring does not re-render the panel nor the Histórico beyond the status itself", async () => {
      const ws = await boot();
      await act(async () => {});
      const history = contentRenders.history;
      const frame = contentRenders.frame;
      // O próprio status do personagem muda o painel (etiquetas): é a única renderização permitida na chegada.
      update(ws, "c1", [effect("prone")]);
      expect(stackNotice(/Você caiu/)).toBeInTheDocument();
      expect(contentRenders.history).toBe(history);
      const afterGain = contentRenders.frame;
      expect(afterGain - frame).toBeLessThanOrEqual(1);
      // O aviso expirando (ou entrando por cima) é do avisador, fora do painel: zero renderizações.
      act(() => { vi.advanceTimersByTime(10_000); });
      expect(stackNotice(/Você caiu/)).not.toBeInTheDocument();
      expect(contentRenders.frame).toBe(afterGain);
      expect(contentRenders.history).toBe(history);
    });

    it("the X closes it", async () => {
      const ws = await boot();
      update(ws, "c1", [effect("prone")]);
      fireEvent.click(within(stackNotice(/Você caiu/)!).getByRole("button", { name: "Fechar aviso" }));
      expect(stackNotice(/Você caiu/)).not.toBeInTheDocument();
    });

    it("holding the notice with the mouse pauses the clock and resumes the time left", async () => {
      const ws = await boot();
      update(ws, "c1", [effect("prone")]);
      const notice = stackNotice(/Você caiu/)!;
      act(() => { vi.advanceTimersByTime(9_000); });
      fireEvent.pointerEnter(notice, { pointerType: "mouse" });
      act(() => { vi.advanceTimersByTime(60_000); });
      expect(stackNotice(/Você caiu/)).toBeInTheDocument();
      fireEvent.pointerLeave(notice, { pointerType: "mouse" });
      act(() => { vi.advanceTimersByTime(999); });
      expect(stackNotice(/Você caiu/)).toBeInTheDocument();
      act(() => { vi.advanceTimersByTime(1); });
      expect(stackNotice(/Você caiu/)).not.toBeInTheDocument();
    });

    it("an edit of the same status does not notice, and a full state only swaps the base", async () => {
      const ws = await boot();
      fullState(ws, { c1: [effect("bleeding", "b1", { params: { intensity: 2 } })] });
      expect(stackNotice(/sangrando/)).toBeNull();
      update(ws, "c1", [effect("bleeding", "b1", { params: { intensity: 3 }, alias: "Fundo" })]);
      expect(stackNotice(/sangrando/)).toBeNull();
    });

    it("several gains in one message are one notice with every tag", async () => {
      const ws = await boot();
      update(ws, "c1", [effect("prone"), effect("unconscious")]);
      expect(screen.queryAllByRole("status").filter((el) => /Você está inconsciente/.test(el.textContent ?? ""))).toHaveLength(1);
      const notice = stackNotice(/Você está inconsciente/)!;
      expect(within(notice).getByText("Caído")).toBeInTheDocument();
      expect(within(notice).getByText("Inconsciente")).toBeInTheDocument();
    });

    it("says 'Já pode agir' for 6 s when the last blocker leaves", async () => {
      const ws = await boot();
      fullState(ws, { c1: [effect("stunned")] });
      update(ws, "c1", []);
      expect(stackNotice(/Você não está mais atordoado/)).toHaveTextContent("Já pode agir.");
      act(() => { vi.advanceTimersByTime(6_000); });
      expect(stackNotice(/Você não está mais atordoado/)).not.toBeInTheDocument();
    });

    it("starts the notice with the name when the player has more than one character", async () => {
      server.use(
        http.get(`${baseUrl}/matches/:id/participants`, () =>
          HttpResponse.json({
            participants: participantsFixture.map((p) => ({
              ...p, characterSheet: { ...p.characterSheet, playerUuid: "user-1" },
            })),
          }),
        ),
      );
      renderPlayerPage();
      const ws = await waitForSocket();
      act(() => ws.onopen?.());
      fullState(ws);
      await waitFor(() => expect(screen.getAllByText("Killua").length).toBeGreaterThan(0));
      update(ws, "c2", [effect("prone")]);
      expect(stackNotice(/Killua:/)).toHaveTextContent("Killua: Você caiu.");
    });
  });

  describe("F5: map edge glow", () => {
    const effect = (kind: string, id = kind, extra: Record<string, unknown> = {}) => ({
      id, kind, params: {}, appliedAt: "2026-06-01T00:00:00Z", ...extra,
    });
    const update = (ws: FakeWS, characterId: string, statusEffects: unknown[]) =>
      act(() => ws.emit("status_effects_updated", { characterId, statusEffects }));
    const fullState = (ws: FakeWS, statusEffects: Record<string, unknown[]> = {}) =>
      act(() =>
        ws.emit("match_full_state", {
          roundMode: "Race", bars: { seq: 1, prices: {}, characters: [], order: [] }, ownQueue: [], statusEffects,
        }),
      );
    const damage = (ws: FakeWS, characterId: string, hpChange: number) =>
      act(() => ws.emit("character_hp_changed", { characterId, hp: 7, maxHp: 30, hpChange }));
    const glow = () => screen.queryByTestId("map-edge-glow");
    async function boot() {
      renderPlayerPage();
      const ws = await waitForSocket();
      act(() => ws.onopen?.());
      fullState(ws);
      await waitFor(() => expect(screen.getAllByText("Gon").length).toBeGreaterThan(0));
      return ws;
    }

    it("flashes in the status color on a gain of my character and stays out of the way of touch", async () => {
      const ws = await boot();
      expect(glow()).toBeNull();
      update(ws, "c1", [effect("bleeding", "b1", { params: { intensity: 2 } })]);
      expect(glow()).toHaveAttribute("data-color", colors.statusEffectLife);
      expect(glow()).toHaveStyle({ pointerEvents: "none" });
    });

    it("covers the whole stage and never depends on --stage-bottom-inset", async () => {
      const ws = await boot();
      update(ws, "c1", [effect("bleeding", "b1", { params: { intensity: 2 } })]);
      const classes = Array.from(glow()!.classList);
      // O repo não usa jest-styled-components: lê-se o CSS emitido no <style>.
      const css = Array.from(document.querySelectorAll("style")).map((el) => el.textContent ?? "").join("\n");
      const rule = classes.map((c) => new RegExp(`\\.${c}\\{([^}]*)\\}`).exec(css)?.[1]).find(Boolean) ?? "";
      expect(rule).toContain("inset:0;");
      expect(rule).not.toContain("--stage-bottom-inset");
    });

    it("uses the aptitude color for a weakened status", async () => {
      const ws = await boot();
      update(ws, "c1", [effect("weakened", "w1", { aptitude: "spiritual" })]);
      expect(glow()).toHaveAttribute("data-color", colors.statusEffectWeakenedSpiritual);
    });

    it("does not flash on an edit, on a full state or on a gain of someone else's character", async () => {
      const ws = await boot();
      fullState(ws, { c1: [effect("bleeding", "b1", { params: { intensity: 2 } })] });
      expect(glow()).toBeNull();
      update(ws, "c1", [effect("bleeding", "b1", { params: { intensity: 3 } })]);
      expect(glow()).toBeNull();
      update(ws, "c2", [effect("prone")]);
      expect(glow()).toBeNull();
    });

    it("flashes red on damage to my character", async () => {
      const ws = await boot();
      damage(ws, "c1", -3);
      expect(glow()).toHaveAttribute("data-color", colors.statusEffectLife);
    });

    it("does not flash on healing or on damage to someone else's character", async () => {
      const ws = await boot();
      damage(ws, "c1", 4);
      damage(ws, "c2", -5);
      expect(glow()).toBeNull();
    });

    it("a full state after a reconnection does not flash again for damage that was already counted", async () => {
      const ws = await boot();
      damage(ws, "c1", -3);
      const first = glow();
      expect(first).not.toBeNull();
      fullState(ws);
      expect(glow()).toBe(first);
    });

    it("the last trigger wins and restarts the glow", async () => {
      const ws = await boot();
      damage(ws, "c1", -3);
      const first = glow();
      update(ws, "c1", [effect("restrained")]);
      expect(glow()).not.toBe(first);
      expect(glow()).toHaveAttribute("data-color", colors.statusEffectBody);
    });

    it("uses the no-peak variant with reduced motion", async () => {
      const restore = mockReducedMotion(true);
      try {
        const ws = await boot();
        damage(ws, "c1", -3);
        expect(glow()).toHaveAttribute("data-motion", "reduced");
      } finally {
        restore();
      }
    });
  });

  // Spec 2026-11-08 §5: o mestre encerrou — o jogador também sai da mesa, com replace.
  it("match_ended sends the player to the match page with the ended notice state", async () => {
    function LocationProbe() {
      const location = useLocation();
      return <div data-testid="location" data-state={JSON.stringify(location.state)}>{location.pathname}</div>;
    }
    renderWithProviders(
      <>
        <GamePlayerPage token="fake-jwt-token" campaignId="campaign-1" matchId="match-1" />
        <LocationProbe />
      </>,
      { route: "/campaigns/campaign-1/matches/match-1/game" },
    );
    const ws = await waitForSocket();
    act(() => {
      ws.onopen?.();
      ws.emit("match_ended", { matchId: "match-1", storyAt: "2000-01-01T09:00:00", gameEndAt: "2026-11-08T22:14:05Z" });
    });
    const probe = await screen.findByText("/campaigns/campaign-1/matches/match-1");
    expect(probe).toHaveAttribute("data-state", JSON.stringify({ endedByMaster: true }));
  });

  // Não é o primeiro teste do describe de propósito: o primeiro paga a partida a frio da página
  // e, com a máquina carregada, passou dos 20 s.
  it("does not re-render the player page while the story clock runs", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-01-01T10:00:00Z"));
    try {
      renderPlayerPage();
      const ws = await waitForSocket();
      act(() => ws.onopen?.());
      // setTimeout falso só depois de conectar (a conexão espera um tique real); o tique do
      // relógio nasce no estado que corre, já sob o timer falso.
      vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"], now: Date.now() });
      act(() =>
        ws.emit("match_full_state", {
          roundMode: "",
          clock: { storyAt: "2000-01-01T09:00:00", running: true, limitAt: null, limitReason: "", seq: 1 },
          bars: { seq: 0, prices: null, characters: null, order: null },
        }),
      );
      const pill = screen.getByRole("status", { name: /Relógio da história/ });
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

    async function openSheet() {
      renderPlayerPage();
      const ws = await waitForSocket();
      act(() => ws.onopen?.());
      await user.click(railButton("Ficha"));
      expect(zone()).toHaveAttribute("data-open", "true");
      await waitFor(() => expect(sheetRenders.last?.uuid).toBe("c1"));
      await settleMotion();
      return ws;
    }

    it("opening and closing the sheet does not re-render the sheet content", async () => {
      await openSheet();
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

    it("another character's HP does not re-render the open sheet, its own HP does", async () => {
      const ws = await openSheet();
      const before = sheetRenders.count;
      act(() => ws.emit("character_hp_changed", { characterId: "c2", hp: 3, maxHp: 10, hpChange: -7 }));
      await settleMotion();
      expect(sheetRenders.count).toBe(before);

      act(() => ws.emit("character_hp_changed", { characterId: "c1", hp: 7, maxHp: 30, hpChange: -3 }));
      await waitFor(() => expect(sheetRenders.last?.status?.health).toMatchObject({ current: 7, max: 30 }));
    });
  });

  // O painel e o Histórico só re-renderizam com os próprios dados: abrir e fechar o Histórico ou a ficha
  // não os toca (eles ficam montados, escondidos, enquanto fechados).
  describe("panel and aside isolation", () => {
    const zone = () => screen.getByTestId("match-sheet-zone");
    const headerHistory = () => screen.getByRole("button", { name: /(Ver|Ocultar) histórico/ });
    const settleMotion = () => act(() => new Promise((r) => setTimeout(r, MOTION_OPEN_MS + MOTION_FALLBACK_MS + 50)));
    async function openBoard() {
      const { queryClient } = renderPlayerPage();
      const ws = await waitForSocket();
      act(() => ws.onopen?.());
      act(() =>
        ws.emit("map_full_state", {
          grid: mapApiFixture.grid, bg: null,
          pieces: [{ pieceId: "piece-c1", slot: { kind: "square", col: 1, row: 1 }, characterId: "c1", visible: true, z: 0 }],
          walls: [], visiblePolygons: [], fogMode: "explored",
        }),
      );
      await screen.findByTestId("map-stub");
      await settleMotion();
      // Sem busca em andamento antes das fotos de renders (a rebusca do Histórico contaria como render a mais).
      await waitFor(() => expect(queryClient.isFetching()).toBe(0));
      return ws;
    }

    it("toggling the Histórico does not re-render the panel content nor the Histórico", async () => {
      await openBoard();
      expect(contentRenders.frame).toBeGreaterThan(0);
      const frame = contentRenders.frame;
      const history = contentRenders.history;
      await user.click(headerHistory());
      expect(screen.getByTestId("match-aside")).toHaveAttribute("data-open", "true");
      await settleMotion();
      await user.click(headerHistory());
      expect(screen.getByTestId("match-aside")).toHaveAttribute("data-open", "false");
      await settleMotion();
      expect(contentRenders.frame).toBe(frame);
      expect(contentRenders.history).toBe(history);
    });

    it("a status change of another character re-renders neither the panel nor the map", async () => {
      const ws = await openBoard();
      act(() => ws.emit("bars_updated", { seq: 1, prices: {}, order: [], characters: [{ characterId: "c1", carry: 0, bars: [] }, { characterId: "c2", carry: 0, bars: [] }] }));
      await settleMotion();
      const frame = contentRenders.frame;
      const map = mapRenders.current;
      act(() =>
        ws.emit("status_effects_updated", {
          characterId: "c2",
          statusEffects: [{ id: "s1", kind: "prone", params: {}, appliedAt: "2026-06-01T00:00:00Z" }],
        }),
      );
      await settleMotion();
      expect(contentRenders.frame).toBe(frame);
      expect(mapRenders.current).toBe(map);
    });

    it("toggling the Histórico before the board arrives does not re-render the panel content", async () => {
      renderPlayerPage();
      const ws = await waitForSocket();
      act(() => ws.onopen?.());
      await settleMotion();
      expect(contentRenders.frame).toBeGreaterThan(0);
      const frame = contentRenders.frame;
      await user.click(headerHistory());
      await settleMotion();
      await user.click(headerHistory());
      await settleMotion();
      expect(contentRenders.frame).toBe(frame);
    });

    it("opening and closing the sheet does not re-render the Histórico", async () => {
      server.use(
        http.get(`${baseUrl}/charactersheets/:id`, ({ params }) =>
          HttpResponse.json({ characterSheet: { ...sheetApiFixture, uuid: params.id } }),
        ),
      );
      await openBoard();
      const history = contentRenders.history;
      await user.click(railButton("Ficha"));
      expect(zone()).toHaveAttribute("data-open", "true");
      await settleMotion();
      await user.click(railButton("Ficha"));
      expect(zone()).toHaveAttribute("data-open", "false");
      await settleMotion();
      expect(contentRenders.history).toBe(history);
    });
  });

  // O mapa (Pixi) é `memo`: só re-renderiza quando o tabuleiro muda, não a cada mudança da página.
  describe("map isolation", () => {
    const zone = () => screen.getByTestId("match-sheet-zone");
    const headerHistory = () => screen.getByRole("button", { name: /(Ver|Ocultar) histórico/ });
    // Todas as fases do abrir/fechar (o fallback dos timers de movimento incluído).
    const settleMotion = () => act(() => new Promise((r) => setTimeout(r, MOTION_OPEN_MS + MOTION_FALLBACK_MS + 50)));

    async function openBoard() {
      renderPlayerPage();
      const ws = await waitForSocket();
      act(() => ws.onopen?.());
      act(() =>
        ws.emit("map_full_state", {
          grid: mapApiFixture.grid, bg: null,
          pieces: [{ pieceId: "piece-c1", slot: { kind: "square", col: 1, row: 1 }, characterId: "c1", visible: true, z: 0 }],
          walls: [], visiblePolygons: [], fogMode: "explored",
        }),
      );
      await screen.findByTestId("map-stub");
      await settleMotion();
      return ws;
    }

    it("does not re-render the map when the sheet opens or the Histórico toggles", async () => {
      await openBoard();
      const before = mapRenders.current;

      await user.click(railButton("Ficha"));
      expect(zone()).toHaveAttribute("data-open", "true");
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

    it("an empty-slot tap with the sheet open still does nothing", async () => {
      await openBoard();
      await user.click(railButton("Ficha"));
      expect(zone()).toHaveAttribute("data-open", "true");
      act(() => emptySlot().click());
      expect(storedDraft()).toBeNull();
      expect(zone()).toHaveAttribute("data-open", "true");
    });

    it("still re-renders the map when the board changes", async () => {
      const ws = await openBoard();
      const before = mapRenders.current;
      act(() =>
        ws.emit("piece_moved", {
          pieceId: "piece-c1", slot: { kind: "square", col: 7, row: 7 }, characterId: "c1", visible: true, z: 0,
        }),
      );
      await waitFor(() => expect(mapRenders.current).toBeGreaterThan(before));
      expect(screen.getByTestId("select-actor-c1")).toHaveAttribute("data-slot", JSON.stringify({ kind: "square", col: 7, row: 7 }));
    });
  });
});

it("shows only the neutral clock pause for six seconds to players", async () => {
  renderPlayerPage();
  const ws = await waitForSocket();
  act(() => ws.onopen?.());
  vi.useFakeTimers();
  try {
    const clock = { storyAt: "2000-01-01T08:30:00", seq: 1, running: false, limitAt: null, limitReason: "" };
    act(() => {
      ws.emit("dying_warning", { at: "2000-01-01T08:30:01", characterIds: ["npc1"] });
      ws.emit("clock_changed", { clock, change: { kind: "pause", reason: "awaitingMaster" } });
    });
    act(() => vi.advanceTimersByTime(5999));
    expect(screen.queryByText(/morrer/)).toBeNull();
    const notice = screen.getByText("O tempo parou, esperando o mestre.");
    act(() => vi.advanceTimersByTime(1));
    expect(notice).not.toBeInTheDocument();
  } finally {
    vi.useRealTimers();
  }
});
