// src/pages/__tests__/CharacterSheetsPage.test.tsx
import { describe, it, expect, vi, beforeEach } from "vitest";
import { http, HttpResponse } from "msw";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { server } from "../../test/server";
import { renderWithProviders } from "../../test/render";
import { sheetSummaryFixture, sheetSummaryApiFixture } from "../../test/fixtures/sheet";
import CharacterSheetsPage from "../CharacterSheetsPage";

const mockNavigate = vi.fn();
vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual<typeof import("react-router-dom")>("react-router-dom");
  return { ...actual, useNavigate: () => mockNavigate };
});

const baseUrl = "http://localhost:5000";

function renderPage(opts: Parameters<typeof renderWithProviders>[1] = {}) {
  return renderWithProviders(<CharacterSheetsPage />, {
    route: "/charactersheets",
    path: "/charactersheets",
    ...opts,
  });
}

describe("CharacterSheetsPage", () => {
  beforeEach(() => {
    mockNavigate.mockReset();
  });

  it("shows 'Carregando personagens…' initially", () => {
    server.use(
      http.get(`${baseUrl}/charactersheets`, async () => {
        await new Promise((r) => setTimeout(r, 50));
        return HttpResponse.json({ characterSheets: [sheetSummaryApiFixture] });
      }),
    );
    renderPage();
    expect(screen.getByText(/Carregando personagens…/i)).toBeInTheDocument();
  });

  it("mostra erro se a API falha", async () => {
    server.use(
      http.get(`${baseUrl}/charactersheets`, () =>
        HttpResponse.json({ error: "x" }, { status: 500 }),
      ),
    );
    renderPage();
    expect(await screen.findByText(/Não foi possível carregar os personagens/i, {}, { timeout: 5000 })).toBeInTheDocument();
  });

  it("shares the campaign lookup and labels only linked cards", async () => {
    const lookup = vi.fn();
    server.use(
      http.get(`${baseUrl}/charactersheets`, () =>
        HttpResponse.json({ characterSheets: [
          sheetSummaryApiFixture,
          { ...sheetSummaryApiFixture, uuid: "sheet-2", nickName: "Outra" },
          { ...sheetSummaryApiFixture, uuid: "sheet-3", nickName: "Livre", campaignUuid: undefined },
        ] }),
      ),
      http.get(`${baseUrl}/campaigns/:id`, ({ params }) => {
        lookup(params.id);
        return HttpResponse.json({ campaign: { name: "O Vale das Lanternas" } });
      }),
    );
    renderPage();
    expect(await screen.findAllByText("O Vale das Lanternas", {}, { timeout: 4000 })).toHaveLength(2);
    expect(screen.getByRole("link", { name: /Livre/ })).not.toHaveTextContent("O Vale das Lanternas");
    expect(lookup).toHaveBeenCalledExactlyOnceWith(sheetSummaryFixture.campaignUuid);
  });

  it("keeps the card usable when the campaign is unavailable", async () => {
    server.use(http.get(`${baseUrl}/campaigns/:id`, () => new HttpResponse(null, { status: 403 })));
    const { queryClient } = renderPage();
    expect(await screen.findByRole("link", { name: /TestNick/ })).toHaveAttribute("href", "/charactersheet/sheet-1");
    await waitFor(() => expect(queryClient.isFetching()).toBe(0), { timeout: 3000 });
    expect(screen.queryByRole("img", { name: "Campanha" })).not.toBeInTheDocument();
    expect(screen.getByText(sheetSummaryFixture.nickName)).toBeInTheDocument();
  });

  it("redireciona pra /charactersheet/new se lista vem vazia", async () => {
    server.use(
      http.get(`${baseUrl}/charactersheets`, () => HttpResponse.json({ characterSheets: [] })),
    );
    renderPage();
    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith("/charactersheet/new", { replace: true });
    });
  });

  it("clicar em 'Criar Nova Ficha' navega pra /charactersheet/new", async () => {
    renderPage();
    const u = userEvent.setup();
    const button = await screen.findByText(/Criar Nova Ficha/i);
    await u.click(button);
    expect(mockNavigate).toHaveBeenCalledWith("/charactersheet/new");
  });

  it("redireciona pra '/' se não há token", () => {
    const { container } = renderPage({ token: null });
    expect(container.querySelector("h1")).toBeNull();
  });
});
