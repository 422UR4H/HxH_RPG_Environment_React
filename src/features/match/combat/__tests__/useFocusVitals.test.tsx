import type { ReactNode } from "react";
import { describe, it, expect } from "vitest";
import { renderHook } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useFocusVitals } from "../useFocusVitals";
import type { FocusSubject } from "../panelFocus";
import type { Participant } from "../../../../types/match";

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    {children}
  </QueryClientProvider>
);

const gon: FocusSubject = { kind: "character", id: "c1", name: "Gon" };
const wall = (maxHp: number): FocusSubject => ({ kind: "wall", id: "w", name: "Porta", wallType: "door", hp: 4, maxHp });
const base = { token: "t", participants: [] as Participant[], liveHp: {} };

describe("useFocusVitals", () => {
  it("gives nothing for a character the viewer cannot see", () => {
    const { result } = renderHook(
      () => useFocusVitals({ ...base, subject: gon, allowed: false, liveHp: { c1: { hp: 3, maxHp: 9 } } }),
      { wrapper },
    );
    expect(result.current).toEqual({});
  });

  it("prefers the live hp for an allowed character", () => {
    const { result } = renderHook(
      () => useFocusVitals({ ...base, subject: gon, allowed: true, liveHp: { c1: { hp: 3, maxHp: 9 } } }),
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
});
