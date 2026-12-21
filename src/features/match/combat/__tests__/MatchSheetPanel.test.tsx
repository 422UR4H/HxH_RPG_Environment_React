import { describe, it, expect, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import MatchSheetPanel from "../MatchSheetPanel";
import { renderWithProviders } from "../../../../test/render";
import { server } from "../../../../test/server";
import { sheetApiFixture } from "../../../../test/fixtures/sheet";

// A ficha de verdade, embrulhada: conta as próprias renderizações e guarda a última ficha recebida.
const { sheetRenders } = vi.hoisted(() => ({
  sheetRenders: { count: 0, last: undefined as { uuid?: string; status?: Partial<Record<"health" | "stamina", { current: number; max: number }>> } | undefined },
}));
vi.mock("../../../sheet/CharacterSheetTemplate", async (importOriginal) => {
  const original = await importOriginal<typeof import("../../../sheet/CharacterSheetTemplate")>();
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

describe("MatchSheetPanel", () => {
  it("sem sheet escolhida, só a dica", () => {
    renderWithProviders(<MatchSheetPanel token="t" sheetUuid={undefined} />);
    expect(screen.getByText(/Toque num personagem/)).toBeInTheDocument();
  });

  it("o texto vazio é configurável (mestre)", () => {
    renderWithProviders(<MatchSheetPanel token="t" sheetUuid={undefined} emptyHint="Toque numa peça." />);
    expect(screen.getByText("Toque numa peça.")).toBeInTheDocument();
    expect(screen.queryByText(/Toque num personagem/)).not.toBeInTheDocument();
  });

  it("com sheet: sem cabeçalho de nickname nem botão de fechar a ficha", () => {
    renderWithProviders(<MatchSheetPanel token="t" sheetUuid="c1" />);
    expect(screen.getByTestId("match-sheet")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Fechar ficha" })).not.toBeInTheDocument();
  });

  it("shows a centered empty state until a sheet is chosen", () => {
    renderWithProviders(
      <MatchSheetPanel token="t" sheetUuid={undefined} emptyHint="Toque numa peça ou num personagem para abrir a ficha." />,
    );
    const hint = screen.getByText("Toque numa peça ou num personagem para abrir a ficha.");
    expect(hint.closest('[data-testid="match-sheet-empty"]')).not.toBeNull();
  });

  it("uses Clique when the pointer is fine (mouse)", () => {
    const original = window.matchMedia;
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query === "(pointer: fine)",
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
      onchange: null,
    }));
    try {
      renderWithProviders(<MatchSheetPanel token="t" sheetUuid={undefined} />);
      expect(screen.getByText(/Clique num personagem/)).toBeInTheDocument();
    } finally {
      window.matchMedia = original;
    }
  });

  describe("with memo", () => {
    const baseUrl = "http://localhost:5000";
    const loaded = (id: string) => waitFor(() => expect(sheetRenders.last?.uuid).toBe(id));
    const hint = "Toque numa peça.";

    function serveSheets() {
      server.use(
        http.get(`${baseUrl}/charactersheets/:id`, ({ params }) =>
          HttpResponse.json({ characterSheet: { ...sheetApiFixture, uuid: params.id } }),
        ),
      );
    }

    it("does not re-render the sheet when the page re-renders with the same props", async () => {
      serveSheets();
      const hp = { hp: { current: 5, max: 10 } };
      const { rerender } = renderWithProviders(<MatchSheetPanel token="t" sheetUuid="c1" liveVitals={hp} emptyHint={hint} />);
      await loaded("c1");
      const before = sheetRenders.count;
      rerender(<MatchSheetPanel token="t" sheetUuid="c1" liveVitals={hp} emptyHint={hint} />);
      expect(sheetRenders.count).toBe(before);
    });

    it("switching character re-renders with the new sheet", async () => {
      serveSheets();
      const { rerender } = renderWithProviders(<MatchSheetPanel token="t" sheetUuid="c1" />);
      await loaded("c1");
      rerender(<MatchSheetPanel token="t" sheetUuid="c2" />);
      await loaded("c2");
    });

    it("live HP still reaches the open sheet", async () => {
      serveSheets();
      const { rerender } = renderWithProviders(<MatchSheetPanel token="t" sheetUuid="c1" liveVitals={{ hp: { current: 5, max: 10 } }} />);
      await loaded("c1");
      expect(sheetRenders.last?.status?.health).toMatchObject({ current: 5, max: 10 });
      rerender(<MatchSheetPanel token="t" sheetUuid="c1" liveVitals={{ hp: { current: 2, max: 10 }, sp: { current: 3, max: 90 } }} />);
      expect(sheetRenders.last?.status?.health).toMatchObject({ current: 2, max: 10 });
      expect(sheetRenders.last?.status?.stamina).toMatchObject({ current: 3, max: 90 });
    });
  });
});
