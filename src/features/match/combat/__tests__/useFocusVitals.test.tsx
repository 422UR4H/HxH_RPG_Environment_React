import type { ReactNode } from "react";
import { describe, it, expect } from "vitest";
import { http, HttpResponse } from "msw";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useFocusVitals } from "../useFocusVitals";
import type { FocusSubject } from "../panelFocus";
import type { Participant } from "../../../../types/match";
import { server } from "../../../../test/server";
import { sheetApiFixture } from "../../../../test/fixtures/sheet";

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    {children}
  </QueryClientProvider>
);

// Um client só por teste: o `wrapper` acima cria outro a cada render.
function withClient() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
}

const gon: FocusSubject = { kind: "character", id: "c1", name: "Gon" };
const wall = (maxHp: number): FocusSubject => ({ kind: "wall", id: "w", name: "Porta", wallType: "door", hp: 4, maxHp });
const base = { token: "t", participants: [] as Participant[], liveVitals: {} };

describe("useFocusVitals", () => {
  it("gives nothing for a character the viewer cannot see", () => {
    const { result } = renderHook(
      () => useFocusVitals({ ...base, subject: gon, allowed: false, liveVitals: { c1: { hp: { current: 3, max: 9 } } } }),
      { wrapper },
    );
    expect(result.current).toEqual({});
  });

  it("prefers the live hp for an allowed character", () => {
    const { result } = renderHook(
      () => useFocusVitals({ ...base, subject: gon, allowed: true, liveVitals: { c1: { hp: { current: 3, max: 9 } } } }),
      { wrapper },
    );
    expect(result.current.hp).toEqual({ current: 3, max: 9 });
  });

  it("shows the wall life only when it is destructible, and never stamina", () => {
    const hit = renderHook(() => useFocusVitals({ ...base, subject: wall(10), allowed: false }), { wrapper });
    expect(hit.result.current).toEqual({ hp: { current: 4, max: 10 } });
    const solid = renderHook(() => useFocusVitals({ ...base, subject: wall(0), allowed: false }), { wrapper });
    expect(solid.result.current).toEqual({});
  });

  it("falls back to the participant's private bars, and the sheet's stamina wins over them", async () => {
    server.use(
      http.get("http://localhost:5000/charactersheets/:id", () =>
        HttpResponse.json({
          characterSheet: {
            ...sheetApiFixture,
            status: {
              health: { min: 0, current: 50, max: 60 },
              stamina: { min: 0, current: 70, max: 80 },
            },
          },
        }),
      ),
    );
    const participants = [
      {
        characterSheet: {
          uuid: "c1",
          private: { health: { min: 0, current: 18, max: 20 }, stamina: { min: 0, current: 5, max: 10 } },
        },
      },
    ] as unknown as Participant[];
    const { result } = renderHook(
      () => useFocusVitals({ ...base, subject: gon, allowed: true, participants }),
      { wrapper: withClient() },
    );
    // Antes da ficha chegar, tudo vem do participante.
    expect(result.current).toEqual({ hp: { current: 18, max: 20 }, sp: { current: 5, max: 10 } });
    await waitFor(() => expect(result.current.sp).toEqual({ current: 70, max: 80 }));
    expect(result.current.hp).toEqual({ current: 18, max: 20 });
  });
});
