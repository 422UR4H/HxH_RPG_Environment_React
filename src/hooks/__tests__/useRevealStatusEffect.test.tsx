import { describe, it, expect } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { http, HttpResponse } from "msw";
import type { ReactNode } from "react";
import { server } from "../../test/server";
import { useRevealStatusEffect } from "../useRevealStatusEffect";

const baseUrl = "http://localhost:5000";

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  return { client, wrapper };
}

describe("useRevealStatusEffect", () => {
  it("posts the reveal and invalidates the match history on success", async () => {
    const urls: string[] = [];
    server.use(http.post(`${baseUrl}/matches/:matchId/status-effects/:effectId/reveal`, ({ request }) => {
      urls.push(new URL(request.url).pathname);
      return new HttpResponse(null, { status: 204 });
    }));
    const { client, wrapper } = setup();
    client.setQueryData(["matchHistory", "tok", "m1"], { history: { scenes: [], characters: {} }, fetchStartedAt: 1 });
    client.setQueryData(["matchHistory", "tok", "other"], { history: { scenes: [], characters: {} }, fetchStartedAt: 1 });
    const { result } = renderHook(() => useRevealStatusEffect("tok", "m1"), { wrapper });
    await act(async () => { await result.current.mutateAsync("e1"); });
    expect(urls).toEqual(["/matches/m1/status-effects/e1/reveal"]);
    expect(client.getQueryState(["matchHistory", "tok", "m1"])?.isInvalidated).toBe(true);
    expect(client.getQueryState(["matchHistory", "tok", "other"])?.isInvalidated).toBe(false);
  });

  it("does not invalidate when the server refuses, and exposes the error", async () => {
    server.use(http.post(`${baseUrl}/matches/:matchId/status-effects/:effectId/reveal`, () =>
      HttpResponse.json({ detail: "Só o mestre da partida pode revelar." }, { status: 403 })));
    const { client, wrapper } = setup();
    client.setQueryData(["matchHistory", "tok", "m1"], { history: { scenes: [], characters: {} }, fetchStartedAt: 1 });
    const { result } = renderHook(() => useRevealStatusEffect("tok", "m1"), { wrapper });
    act(() => { result.current.mutate("e1"); });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(client.getQueryState(["matchHistory", "tok", "m1"])?.isInvalidated).toBe(false);
  });
});
