// src/pages/__tests__/CampaignPage.test.tsx
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { http, HttpResponse } from "msw";
import { screen, waitFor, within } from "@testing-library/react";
import { Route, Routes } from "react-router-dom";
import userEvent from "@testing-library/user-event";
import { server } from "../../test/server";
import { renderWithProviders } from "../../test/render";
import { campaignFixture, campaignApiFixture, campaignAsMasterApi } from "../../test/fixtures/campaign";
import { pendingSheetApiFixture } from "../../test/fixtures/sheet";
import { masterUserFixture, userFixture } from "../../test/fixtures/user";
import { mapApiFixture } from "../../test/fixtures/map";
import CampaignPage from "../CampaignPage";

const mockNavigate = vi.fn();
vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual<typeof import("react-router-dom")>("react-router-dom");
  return { ...actual, useNavigate: () => mockNavigate };
});


// O setup devolve sempre `matches: false` (max-width = tela larga); aqui responde por largura.
const originalMatchMedia = window.matchMedia;
function setWidth(px: number) {
  window.matchMedia = ((query: string) => {
    const max = /max-width:\s*(\d+)px/.exec(query);
    return {
      matches: max ? px <= Number(max[1]) : false,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      onchange: null,
      dispatchEvent: () => false,
    };
  }) as typeof window.matchMedia;
}
const baseUrl = "http://localhost:5000";

function renderPage() {
  return renderWithProviders(<CampaignPage />, {
    route: "/campaigns/campaign-1",
    path: "/campaigns/:id",
  });
}

describe("CampaignPage", () => {
  beforeEach(() => {
    mockNavigate.mockReset();
  });

  describe("loading & error", () => {
    it("shows 'Carregando campanha…' while the request resolves", () => {
      server.use(
        http.get(`${baseUrl}/campaigns/:id`, async () => {
          await new Promise((r) => setTimeout(r, 50));
          return HttpResponse.json({ campaign: campaignApiFixture });
        }),
      );
      renderPage();
      expect(screen.getByText(/Carregando campanha…/i)).toBeInTheDocument();
    });

    it("500 shows the error with 'Tentar de novo'", async () => {
      server.use(
        http.get(`${baseUrl}/campaigns/:id`, () =>
          HttpResponse.json({ error: "server error" }, { status: 500 }),
        ),
      );
      renderPage();
      expect(
        await screen.findByText("Não foi possível carregar a campanha", {}, { timeout: 5000 }),
      ).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Tentar de novo" })).toBeInTheDocument();
    });

    it("404 shows 'Campanha não encontrada' with the path to the list", async () => {
      server.use(
        http.get(`${baseUrl}/campaigns/:id`, () =>
          HttpResponse.json({ error: "not found" }, { status: 404 }),
        ),
      );
      renderPage();
      expect(await screen.findByText("Campanha não encontrada", {}, { timeout: 5000 })).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Ver campanhas" })).toHaveAttribute(
        "href",
        "/campaigns",
      );
      expect(screen.queryByRole("button", { name: "Tentar de novo" })).not.toBeInTheDocument();
    });

    it("redirects to login without a token", async () => {
      renderWithProviders(
        <Routes>
          <Route path="/campaigns/:id" element={<CampaignPage />} />
          <Route path="/" element={<div>login</div>} />
        </Routes>,
        { route: "/campaigns/campaign-1", token: null },
      );
      expect(await screen.findByText("login")).toBeInTheDocument();
    });

    it("mostra 'Campanha não encontrada' quando response é null", async () => {
      server.use(
        http.get(`${baseUrl}/campaigns/:id`, () => HttpResponse.json({ campaign: null })),
      );
      renderPage();
      expect(await screen.findByText(/Campanha n[ãa]o encontrada/i)).toBeInTheDocument();
    });
  });

  describe("como Master", () => {
    it("exibe botão 'Criar NPC' na sidebar", async () => {
      server.use(
        http.get(`${baseUrl}/campaigns/:id`, () =>
          HttpResponse.json({ campaign: campaignAsMasterApi(masterUserFixture.user.uuid) }),
        ),
      );
      renderWithProviders(<CampaignPage />, {
        route: "/campaigns/campaign-1", path: "/campaigns/:id", user: masterUserFixture,
      });
      expect(await screen.findByText(/Criar NPC/i)).toBeInTheDocument();
    });

    it("exibe botão 'Criar Partida' no main content", async () => {
      server.use(
        http.get(`${baseUrl}/campaigns/:id`, () =>
          HttpResponse.json({ campaign: campaignAsMasterApi(masterUserFixture.user.uuid) }),
        ),
      );
      renderWithProviders(<CampaignPage />, {
        route: "/campaigns/campaign-1", path: "/campaigns/:id", user: masterUserFixture,
      });
      expect(await screen.findByText(/Criar Partida/i)).toBeInTheDocument();
    });

    it("lista fichas pendentes da campanha inteira", async () => {
      server.use(
        http.get(`${baseUrl}/campaigns/:id`, () =>
          HttpResponse.json({
            campaign: {
              ...campaignAsMasterApi(masterUserFixture.user.uuid),
              pendingSheets: [pendingSheetApiFixture],
            },
          }),
        ),
      );
      renderWithProviders(<CampaignPage />, {
        route: "/campaigns/campaign-1", path: "/campaigns/:id", user: masterUserFixture,
      });
      expect(await screen.findByText("PendingChar")).toBeInTheDocument();
    });
  });

  describe("como Player com ficha", () => {
    it("NÃO exibe botões de Master", async () => {
      renderWithProviders(<CampaignPage />, {
        route: "/campaigns/campaign-1", path: "/campaigns/:id", user: userFixture,
      });
      expect(await screen.findByText(campaignFixture.name.toUpperCase())).toBeInTheDocument();
      expect(screen.queryByText(/Criar NPC/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/Criar Partida/i)).not.toBeInTheDocument();
    });

    it("exibe 'Submeter Ficha' quando location.state tem sheetId", async () => {
      renderWithProviders(<CampaignPage />, {
        route: "/campaigns/campaign-1", path: "/campaigns/:id", user: userFixture,
        state: { sheetId: "sheet-1", sheetNick: "MyChar" },
      });
      expect(await screen.findByText(/Submeter Ficha/i)).toBeInTheDocument();
    });

    it("mostra erro de conflito 409 ao submeter ficha com nick duplicado", async () => {
      const conflictNick = "DupeNick";
      server.use(
        http.get(`${baseUrl}/campaigns/:id`, () =>
          HttpResponse.json({
            campaign: {
              ...campaignApiFixture,
              characterSheets: [
                { uuid: "existing-sheet", nickName: conflictNick, playerUuid: "other-user", coverUrl: null, avatarUrl: null, createdAt: "2025-01-01T00:00:00.000Z", updatedAt: "2025-01-01T00:00:00.000Z", fullName: "Existing", alignment: "Neutral", characterClass: "Especialista", birthday: "2000-01-01", categoryName: "Emissor", level: 1, points: 0, currExp: 0, nextLvlBaseExp: 100, talentLvl: 1, physicalsLvl: 1, mentalsLvl: 1, spiritualsLvl: 1, skillsLvl: 1, stamina: { min: 0, current: 100, max: 100 }, health: { min: 0, current: 100, max: 100 } },
              ],
            },
          }),
        ),
      );
      renderWithProviders(<CampaignPage />, {
        route: "/campaigns/campaign-1", path: "/campaigns/:id", user: userFixture,
        state: { sheetId: "sheet-1", sheetNick: conflictNick },
      });
      const user = userEvent.setup();
      const submitButton = await screen.findByText(/Submeter Ficha/i);
      await user.click(submitButton);
      expect(await screen.findByText(/Já existe um personagem com o nick/i)).toBeInTheDocument();
    });
  });

  describe("navegação", () => {
    it("clicar em personagem na sidebar chama navigate para /charactersheet/:uuid", async () => {
      server.use(
        http.get(`${baseUrl}/campaigns/:id`, () =>
          HttpResponse.json({
            campaign: {
              ...campaignAsMasterApi(masterUserFixture.user.uuid),
              characterSheets: [
                {
                  uuid: "sheet-clickable",
                  nickName: "Clickable",
                  playerUuid: "user-2",
                  coverUrl: null,
                  avatarUrl: null,
                  fullName: "Click Me",
                  characterClass: "Especialista",
                  alignment: "Neutral",
                  birthday: "2000-01-01",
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
                  stamina: { min: 0, current: 100, max: 100 },
                  health: { min: 0, current: 100, max: 100 },
                  createdAt: "2025-01-01T00:00:00.000Z",
                  updatedAt: "2025-01-01T00:00:00.000Z",
                },
              ],
            },
          }),
        ),
      );
      renderWithProviders(<CampaignPage />, {
        route: "/campaigns/campaign-1", path: "/campaigns/:id", user: masterUserFixture,
      });
      const user = userEvent.setup();
      const charItem = await screen.findByText("Clickable");
      await user.click(charItem);
      await waitFor(() => {
        expect(mockNavigate).toHaveBeenCalledWith(
          "/charactersheet/sheet-clickable",
          expect.objectContaining({ state: expect.any(Object) }),
        );
      });
    });

    it("clicar em 'Criar NPC' chama navigate para /campaigns/:id/npcs/new", async () => {
      server.use(
        http.get(`${baseUrl}/campaigns/:id`, () =>
          HttpResponse.json({ campaign: campaignAsMasterApi(masterUserFixture.user.uuid) }),
        ),
      );
      renderWithProviders(<CampaignPage />, {
        route: "/campaigns/campaign-1", path: "/campaigns/:id", user: masterUserFixture,
      });
      const user = userEvent.setup();
      await user.click(await screen.findByText(/Criar NPC/i));
      expect(mockNavigate).toHaveBeenCalledWith("/campaigns/campaign-1/npcs/new");
    });
  });

  describe("sidebar de regras", () => {
    it("exibe a sidebar de regras com as seções", async () => {
      renderPage();
      expect(
        await screen.findByRole("heading", { name: /^REGRAS$/i }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("heading", { name: "Sistema de Combate" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("heading", { name: "Progressão de Personagens" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("heading", { name: "Nen & Habilidades" }),
      ).toBeInTheDocument();
    });
  });

  describe("sidebar de regras em tela estreita", () => {
    afterEach(() => {
      window.matchMedia = originalMatchMedia;
    });

    it("recolhe em aba REGRAS; abre a gaveta ao clicar e fecha com Esc", async () => {
      setWidth(1000);
      const u = userEvent.setup();
      renderPage();
      const tab = await screen.findByRole("button", { name: "REGRAS" });
      expect(screen.queryByRole("heading", { name: "Sistema de Combate" })).not.toBeInTheDocument();
      await u.click(tab);
      expect(screen.getByRole("heading", { name: "Sistema de Combate" })).toBeInTheDocument();
      await u.keyboard("{Escape}");
      await waitFor(() =>
        expect(screen.queryByRole("heading", { name: "Sistema de Combate", hidden: true })).not.toBeInTheDocument(),
      );
    });
  });

  describe("delete campanha", () => {
    it("exibe 'Gerenciar' para master", async () => {
      server.use(
        http.get(`${baseUrl}/campaigns/:id`, () =>
          HttpResponse.json({ campaign: campaignAsMasterApi(masterUserFixture.user.uuid) }),
        ),
      );
      renderWithProviders(<CampaignPage />, {
        route: "/campaigns/campaign-1",
        path: "/campaigns/:id",
        user: masterUserFixture,
      });
      expect(await screen.findByText(/Gerenciar/i)).toBeInTheDocument();
    });

    it("não exibe 'Gerenciar' para player", async () => {
      renderWithProviders(<CampaignPage />, {
        route: "/campaigns/campaign-1",
        path: "/campaigns/:id",
        user: userFixture,
      });
      expect(await screen.findByText(campaignFixture.name.toUpperCase())).toBeInTheDocument();
      expect(screen.queryByText(/Gerenciar/i)).not.toBeInTheDocument();
    });

    it("delete com sucesso navega para /campaigns", async () => {
      server.use(
        http.get(`${baseUrl}/campaigns/:id`, () =>
          HttpResponse.json({ campaign: campaignAsMasterApi(masterUserFixture.user.uuid) }),
        ),
        http.delete(`${baseUrl}/campaigns/:id`, () =>
          new HttpResponse(null, { status: 204 }),
        ),
      );
      renderWithProviders(<CampaignPage />, {
        route: "/campaigns/campaign-1",
        path: "/campaigns/:id",
        user: masterUserFixture,
      });
      const user = userEvent.setup();
      await user.click(await screen.findByText(/Gerenciar/i));
      await user.click(screen.getByText(/Excluir/i));
      await user.click(await screen.findByRole("button", { name: "Excluir" }));
      await waitFor(() => {
        expect(mockNavigate).toHaveBeenCalledWith("/campaigns");
      });
    });

    it("delete 422 exibe mensagem 'partida iniciada'", async () => {
      server.use(
        http.get(`${baseUrl}/campaigns/:id`, () =>
          HttpResponse.json({ campaign: campaignAsMasterApi(masterUserFixture.user.uuid) }),
        ),
        http.delete(`${baseUrl}/campaigns/:id`, () =>
          HttpResponse.json({ error: "has started match" }, { status: 422 }),
        ),
      );
      renderWithProviders(<CampaignPage />, {
        route: "/campaigns/campaign-1",
        path: "/campaigns/:id",
        user: masterUserFixture,
      });
      const user = userEvent.setup();
      await user.click(await screen.findByText(/Gerenciar/i));
      await user.click(screen.getByText(/Excluir/i));
      await user.click(await screen.findByRole("button", { name: "Excluir" }));
      expect(
        await screen.findByText(/partida iniciada e não pode ser deletada/i),
      ).toBeInTheDocument();
    });

    it("campanha com partida iniciada exibe 'Excluir' desabilitado com motivo", async () => {
      const campaignWithStartedMatch = {
        ...campaignAsMasterApi(masterUserFixture.user.uuid),
        matches: [
          {
            uuid: "match-started",
            campaignUuid: "campaign-1",
            masterUuid: masterUserFixture.user.uuid,
            title: "Partida Iniciada",
            briefInitialDescription: "Brief",
            description: "Desc",
            isPublic: true,
            gameScheduledAt: "2025-01-01T10:00:00Z",
            gameStartAt: "2025-01-01T10:05:00Z",
            storyStartAt: "2025-01-01",
            createdAt: "2025-01-01T00:00:00.000Z",
            updatedAt: "2025-01-01T00:00:00.000Z",
          },
        ],
      };
      server.use(
        http.get(`${baseUrl}/campaigns/:id`, () =>
          HttpResponse.json({ campaign: campaignWithStartedMatch }),
        ),
      );
      renderWithProviders(<CampaignPage />, {
        route: "/campaigns/campaign-1",
        path: "/campaigns/:id",
        user: masterUserFixture,
      });
      const user = userEvent.setup();
      await user.click(await screen.findByText(/Gerenciar/i));
      const deleteButton = screen.getByRole("menuitem", { name: /Excluir/i });
      expect(deleteButton).toHaveAttribute("aria-disabled", "true");
      expect(deleteButton).toHaveAccessibleDescription(
        "Campanha com partida iniciada não pode ser excluída: o histórico é do grupo.",
      );
      await user.click(deleteButton);
      expect(screen.queryByText(/Tem certeza que deseja excluir esta campanha/i)).not.toBeInTheDocument();
    });

    it("'Criar Partida' em BottomActions chama navigate", async () => {
      server.use(
        http.get(`${baseUrl}/campaigns/:id`, () =>
          HttpResponse.json({ campaign: campaignAsMasterApi(masterUserFixture.user.uuid) }),
        ),
      );
      renderWithProviders(<CampaignPage />, {
        route: "/campaigns/campaign-1",
        path: "/campaigns/:id",
        user: masterUserFixture,
      });
      const user = userEvent.setup();
      await user.click(await screen.findByRole("button", { name: /Criar Partida/i }));
      expect(mockNavigate).toHaveBeenCalledWith("/campaigns/campaign-1/matches/new");
    });
  });

  describe("aba Mapas — como Master", () => {
    function renderAsMasterOnMapsTab() {
      server.use(
        http.get(`${baseUrl}/campaigns/:id`, () =>
          HttpResponse.json({
            campaign: campaignAsMasterApi(masterUserFixture.user.uuid),
          }),
        ),
        http.get(`${baseUrl}/campaigns/:id/maps`, () =>
          HttpResponse.json({ maps: [mapApiFixture] }),
        ),
      );
      return renderWithProviders(<CampaignPage />, {
        route: "/campaigns/campaign-1?tab=maps",
        path: "/campaigns/:id",
        user: masterUserFixture,
      });
    }

    it("exibe aba 'Mapas' para master", async () => {
      server.use(
        http.get(`${baseUrl}/campaigns/:id`, () =>
          HttpResponse.json({
            campaign: campaignAsMasterApi(masterUserFixture.user.uuid),
          }),
        ),
      );
      renderWithProviders(<CampaignPage />, {
        route: "/campaigns/campaign-1",
        path: "/campaigns/:id",
        user: masterUserFixture,
      });
      expect(await screen.findByRole("button", { name: "Mapas" })).toBeInTheDocument();
    });

    it("NÃO exibe aba 'Mapas' para player", async () => {
      renderWithProviders(<CampaignPage />, {
        route: "/campaigns/campaign-1",
        path: "/campaigns/:id",
        user: userFixture,
      });
      expect(await screen.findByText(campaignFixture.name.toUpperCase())).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Mapas" })).not.toBeInTheDocument();
    });

    it("marks the first tab active when the tab param is unknown", async () => {
      server.use(
        http.get(`${baseUrl}/campaigns/:id`, () =>
          HttpResponse.json({
            campaign: campaignAsMasterApi(masterUserFixture.user.uuid),
          }),
        ),
      );
      renderWithProviders(<CampaignPage />, {
        route: "/campaigns/campaign-1?tab=foo",
        path: "/campaigns/:id",
        user: masterUserFixture,
      });
      const matchesTab = await screen.findByRole("button", { name: "Partidas" });
      expect(matchesTab).toHaveAttribute("aria-current", "true");
      expect(screen.getByRole("button", { name: "Mapas" })).not.toHaveAttribute("aria-current");
      expect(screen.getByRole("navigation", { name: "Seções" })).toBeInTheDocument();
    });

    it("shows the 'Partidas' heading inside the panel for a player", async () => {
      renderWithProviders(<CampaignPage />, {
        route: "/campaigns/campaign-1",
        path: "/campaigns/:id",
        user: userFixture,
      });
      expect(await screen.findByRole("heading", { name: "Partidas" })).toBeInTheDocument();
    });

    it("does not show the 'Partidas' heading for the master", async () => {
      server.use(
        http.get(`${baseUrl}/campaigns/:id`, () =>
          HttpResponse.json({
            campaign: campaignAsMasterApi(masterUserFixture.user.uuid),
          }),
        ),
      );
      renderWithProviders(<CampaignPage />, {
        route: "/campaigns/campaign-1",
        path: "/campaigns/:id",
        user: masterUserFixture,
      });
      await screen.findByRole("button", { name: "Mapas" });
      expect(screen.queryByRole("heading", { name: "Partidas" })).not.toBeInTheDocument();
    });

    it("shows an empty text when the campaign has no matches", async () => {
      server.use(
        http.get(`${baseUrl}/campaigns/:id`, () =>
          HttpResponse.json({ campaign: { ...campaignApiFixture, matches: [] } }),
        ),
      );
      renderPage();
      expect(await screen.findByText("Nenhuma partida ainda.")).toBeInTheDocument();
    });

    it("aba Mapas exibe MapCard com nome e prévia sem fundo", async () => {
      renderAsMasterOnMapsTab();
      expect(
        await screen.findByText("Floresta do Norte"),
      ).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Floresta do Norte/ }).querySelector("svg")).toBeTruthy();
    });

    it("aba Mapas exibe botão 'Criar Mapa'", async () => {
      renderAsMasterOnMapsTab();
      expect(
        await screen.findByRole("button", { name: /Criar Mapa/i }),
      ).toBeInTheDocument();
    });

    it("clicar em 'Criar Mapa' navega para /campaigns/:id/maps/new", async () => {
      renderAsMasterOnMapsTab();
      const user = userEvent.setup();
      await user.click(
        await screen.findByRole("button", { name: /Criar Mapa/i }),
      );
      expect(mockNavigate).toHaveBeenCalledWith(
        "/campaigns/campaign-1/maps/new",
      );
    });

    it("clicar em MapCard navega para /campaigns/:id/maps/:mapId/edit", async () => {
      renderAsMasterOnMapsTab();
      const user = userEvent.setup();
      await user.click(await screen.findByText("Floresta do Norte"));
      expect(mockNavigate).toHaveBeenCalledWith(
        "/campaigns/campaign-1/maps/map-1/edit",
      );
    });

    it("aba Mapas mostra 'Nenhum mapa criado ainda.' quando lista está vazia", async () => {
      server.use(
        http.get(`${baseUrl}/campaigns/:id`, () =>
          HttpResponse.json({
            campaign: campaignAsMasterApi(masterUserFixture.user.uuid),
          }),
        ),
        http.get(`${baseUrl}/campaigns/:id/maps`, () =>
          HttpResponse.json({ maps: [] }),
        ),
      );
      renderWithProviders(<CampaignPage />, {
        route: "/campaigns/campaign-1?tab=maps",
        path: "/campaigns/:id",
        user: masterUserFixture,
      });
      expect(
        await screen.findByText(/Nenhum mapa criado ainda\./i),
      ).toBeInTheDocument();
    });
  });
  describe("rules column (CON-02) and action icons (CON-05)", () => {
    it("shows the rules as coming soon, with the shared footer note and the four cards", async () => {
      server.use(
        http.get(`${baseUrl}/campaigns/:id`, () =>
          HttpResponse.json({ campaign: campaignApiFixture }),
        ),
      );
      renderPage();
      const rules = await screen.findByRole("complementary", { name: /Regras/i });
      expect(within(rules).getByText("Em breve")).toBeInTheDocument();
      expect(
        within(rules).getByText("Mais opções de configuração serão adicionadas em breve."),
      ).toBeInTheDocument();
      for (const title of [
        "Configurações Gerais",
        "Sistema de Combate",
        "Progressão de Personagens",
        "Nen & Habilidades",
      ]) {
        expect(within(rules).getByRole("heading", { name: title })).toBeInTheDocument();
      }
    });

    it("keeps the '+' only on the create action, outside the accessible name", async () => {
      server.use(
        http.get(`${baseUrl}/campaigns/:id`, () =>
          HttpResponse.json({ campaign: campaignAsMasterApi(masterUserFixture.user.uuid) }),
        ),
      );
      renderWithProviders(<CampaignPage />, {
        route: "/campaigns/campaign-1",
        path: "/campaigns/:id",
        user: masterUserFixture,
      });
      const create = await screen.findByRole("button", { name: "Criar Partida" });
      expect(within(create).getByText("+")).toBeInTheDocument();
    });
  });
});
