// src/pages/__tests__/GamePage.test.tsx
//
// GamePage é a ROTA (Tarefa 12): loading guard + escolha da página pelo papel. Os
// comportamentos de tela (mapa, ação, histórico...) são cobertos por
// GamePlayerPage.test.tsx — aqui só o que é responsabilidade da rota.
import { describe, it, expect, vi, beforeEach } from "vitest";
import { http, HttpResponse, delay } from "msw";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { Route, Routes, useLocation, useNavigationType } from "react-router-dom";
import { server } from "../../test/server";
import { renderWithProviders } from "../../test/render";
import { matchApiFixture, matchAsMasterApi, matchEndedApi } from "../../test/fixtures/match";
import { fakeJwt } from "../../test/fakeJwt";
import GamePage from "../GamePage";

const baseUrl = "http://localhost:5000";

function renderPage(opts: Parameters<typeof renderWithProviders>[1] = {}) {
  return renderWithProviders(<GamePage />, {
    route: "/campaigns/campaign-1/matches/match-1/game",
    path: "/campaigns/:campaignId/matches/:matchId/game",
    ...opts,
  });
}

describe("GamePage (rota)", () => {
  const renewed = fakeJwt(Math.floor(Date.now() / 1000) + 172800);
  const windowEndsAt = new Date(Math.floor(Date.now() / 1000) * 1000 + 172800000).toISOString();
  beforeEach(() => {
    sessionStorage.clear();
    server.use(http.post(`${baseUrl}/matches/:id/session`, () =>
      HttpResponse.json({ token: renewed, windowEndsAt }),
    ));
  });

  it("allows retry without opening the table on a transient failure", async () => {
    server.use(
      http.get(`${baseUrl}/matches/:id`, () => HttpResponse.json({ match: matchApiFixture })),
      http.post(`${baseUrl}/matches/:id/session`, () => new HttpResponse(null, { status: 500 }), { once: true }),
      http.get(`${baseUrl}/matches/:id/map`, () => new HttpResponse(null, { status: 204 })),
      http.get(`${baseUrl}/matches/:id/participants`, () => HttpResponse.json({ participants: [] })),
    );
    renderPage();
    const retry = await screen.findByRole("button", { name: "Tentar de novo" });
    expect(screen.queryByRole("button", { name: /^ação$/i })).not.toBeInTheDocument();
    fireEvent.click(retry);
    expect(await screen.findByRole("button", { name: /^ação$/i })).toBeInTheDocument();
  });

  it("ignores a renewal after another tab changes accounts", async () => {
    const latest = JSON.stringify({ token: "another-account" });
    server.use(
      http.get(`${baseUrl}/matches/:id`, () => HttpResponse.json({ match: matchApiFixture })),
      http.post(`${baseUrl}/matches/:id/session`, () => {
        localStorage.setItem("token", latest);
        return HttpResponse.json({ token: renewed, windowEndsAt: new Date(Date.now()+10000).toISOString() });
      }),
    );
    renderPage();
    expect(await screen.findByText(/sessão mudou/i)).toBeInTheDocument();
    expect(localStorage.getItem("token")).toBe(latest);
  });

  it("mostra o loading guard enquanto a partida ainda não chegou", async () => {
    server.use(
      http.get(`${baseUrl}/matches/:id`, async () => {
        await delay(30);
        return HttpResponse.json({ match: matchApiFixture });
      }),
      http.get(`${baseUrl}/matches/:id/map`, () => new HttpResponse(null, { status: 204 })),
      http.get(`${baseUrl}/matches/:id/participants`, () =>
        HttpResponse.json({ participants: [] }),
      ),
    );

    renderPage();

    expect(screen.getByText(/carregando partida/i)).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByText(/carregando partida/i)).not.toBeInTheDocument(),
    );
  });

  it("monta GamePlayerPage para quem não é mestre", async () => {
    server.use(
      http.get(`${baseUrl}/matches/:id`, () => HttpResponse.json({ match: matchApiFixture })),
      http.get(`${baseUrl}/matches/:id/map`, () => new HttpResponse(null, { status: 204 })),
      http.get(`${baseUrl}/matches/:id/participants`, () =>
        HttpResponse.json({ participants: [] }),
      ),
    );

    renderPage();

    expect(await screen.findByRole("button", { name: /^ação$/i })).toBeInTheDocument();
  });

  it("sends expired logins back to the requested table", async () => {
    function Location() { return <span>{useLocation().search}</span>; }
    renderWithProviders(<Routes>
      <Route path="/campaigns/:campaignId/matches/:matchId/game" element={<GamePage />} />
      <Route path="/" element={<Location />} />
    </Routes>, { token: fakeJwt(1), route: "/campaigns/c/matches/m/game" });
    expect(await screen.findByText("?mesa=%2Fcampaigns%2Fc%2Fmatches%2Fm%2Fgame")).toBeInTheDocument();
  });

  it("resumes on reload, but a copied tab or departure must prepare again", async () => {
    let requests = 0;
    server.use(
      http.get(`${baseUrl}/matches/:id`, () => HttpResponse.json({ match: matchApiFixture })),
      http.get(`${baseUrl}/matches/:id/map`, () => new HttpResponse(null, { status: 204 })),
      http.get(`${baseUrl}/matches/:id/participants`, () => HttpResponse.json({ participants: [] })),
      http.post(`${baseUrl}/matches/:id/session`, () => {
        requests++;
        return HttpResponse.json({ token: renewed, windowEndsAt });
      }),
    );
    const first = renderPage();
    await screen.findByRole("button", { name: /^ação$/i });
    const saved = sessionStorage.getItem("tableEntry")!;
    expect(saved).toBeTruthy();
    first.unmount();
    expect(sessionStorage.getItem("tableEntry")).toBeNull();
    const nav = vi.fn(() => [{ type: "reload" }]);
    const original = performance.getEntriesByType;
    performance.getEntriesByType = nav as unknown as typeof original;
    try {
      sessionStorage.setItem("tableEntry", saved);
      const reload = renderPage({ token: renewed });
      await screen.findByRole("button", { name: /^ação$/i });
      expect(requests).toBe(1);
      reload.unmount();
      nav.mockReturnValue([{ type: "navigate" }]);
      sessionStorage.setItem("tableEntry", saved);
      renderPage({ token: renewed });
      await screen.findByRole("button", { name: /^ação$/i });
      expect(requests).toBe(2);
    } finally {
      performance.getEntriesByType = original;
    }
  }, 10000);

  it("leaves fullscreen when the route unmounts", async () => {
    server.use(
      http.get(`${baseUrl}/matches/:id`, () => HttpResponse.json({ match: matchApiFixture })),
      http.get(`${baseUrl}/matches/:id/map`, () => new HttpResponse(null, { status: 204 })),
      http.get(`${baseUrl}/matches/:id/participants`, () =>
        HttpResponse.json({ participants: [] }),
      ),
    );
    const exit = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(document, "fullscreenElement", { configurable: true, writable: true, value: document.documentElement });
    Object.defineProperty(document, "exitFullscreen", { configurable: true, writable: true, value: exit });

    try {
      const { unmount } = renderPage();
      await screen.findByRole("button", { name: /^ação$/i });
      unmount();
      expect(exit).toHaveBeenCalled();
    } finally {
      delete (document as unknown as Record<string, unknown>).fullscreenElement;
      delete (document as unknown as Record<string, unknown>).exitFullscreen;
    }
  });

  // Tarefa 13: o ramo do mestre monta GameMasterPage — rail Fila/Agir, não Ação.
  // Esta rota não muda de caminho.
  it("monta GameMasterPage para o mestre", async () => {
    server.use(
      http.get(`${baseUrl}/matches/:id`, () =>
        HttpResponse.json({ match: matchAsMasterApi("user-1") }),
      ),
      http.get(`${baseUrl}/matches/:id/map`, () => new HttpResponse(null, { status: 204 })),
      http.get(`${baseUrl}/matches/:id/participants`, () =>
        HttpResponse.json({ participants: [] }),
      ),
    );

    renderPage();

    expect(await screen.findByRole("button", { name: /^fila/i })).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem("token")!).token).toBe(renewed);
    expect(screen.getByRole("button", { name: /^agir$/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^ação$/i })).not.toBeInTheDocument();
  });

  it("500 on the match shows the error with 'Tentar de novo', not an endless loading", async () => {
    server.use(
      http.get(`${baseUrl}/matches/:id`, () =>
        HttpResponse.json({ error: "x" }, { status: 500 }),
      ),
    );
    renderPage();
    expect(
      await screen.findByText("Não foi possível carregar a partida", {}, { timeout: 5000 }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/carregando partida/i)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tentar de novo" })).toBeInTheDocument();
  });

  it("404 on the match shows 'Partida não encontrada' with a way back to the campaign", async () => {
    server.use(
      http.get(`${baseUrl}/matches/:id`, () =>
        HttpResponse.json({ error: "not found" }, { status: 404 }),
      ),
    );
    renderPage();
    expect(await screen.findByText("Partida não encontrada", {}, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Tentar de novo" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Voltar para a campanha" })).toHaveAttribute(
      "href",
      "/campaigns/campaign-1",
    );
  });
  // Review Focus 3: /game de uma partida encerrada nunca monta a mesa e sai do histórico.
  describe("finished match", () => {
    function MatchProbe() {
      const location = useLocation();
      return (
        <div data-testid="match-page" data-nav={useNavigationType()} data-state={JSON.stringify(location.state)}>
          {location.pathname}
        </div>
      );
    }

    function renderRoutes() {
      return renderWithProviders(
        <Routes>
          <Route path="/campaigns/:campaignId/matches/:matchId/game" element={<GamePage />} />
          <Route path="/campaigns/:campaignId/matches/:matchId" element={<MatchProbe />} />
        </Routes>,
        { route: "/campaigns/campaign-1/matches/match-1/game" },
      );
    }

    it.each([
      ["player", matchEndedApi()],
      ["master", { ...matchEndedApi(), masterUuid: "user-1" }],
    ])("redirects the %s to the match page with replace", async (_who, match) => {
      server.use(http.get(`${baseUrl}/matches/:id`, () => HttpResponse.json({ match })));
      renderRoutes();
      const page = await screen.findByTestId("match-page");
      expect(page).toHaveTextContent("/campaigns/campaign-1/matches/match-1");
      expect(page).toHaveAttribute("data-nav", "REPLACE");
      // Mesmo se a mesa rebuscar a partida antes de sair, o aviso de encerramento vai junto.
      expect(page).toHaveAttribute("data-state", JSON.stringify({ endedByMaster: true }));
      expect(screen.queryByRole("button", { name: /^fila/i })).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /^ação$/i })).not.toBeInTheDocument();
    });
  });
});
