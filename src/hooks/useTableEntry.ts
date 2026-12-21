import { useEffect, useState } from "react";
import { clearEntry, currentToken, resumeEntry, saveEntry } from "../features/auth/tableSession";
import { isApiError } from "../services/httpClient";
import { matchService } from "../services/matchService";
import { getApiErrorDetail } from "../utils/apiError";
import useToken from "./useToken";

type Entry =
  | { status: "loading" | "inactive" | "changed" }
  | { status: "ready"; token: string; until: string }
  | { status: "error"; message: string; retry: () => void };

export function useTableEntry(token: string, match: string | undefined, user: string | undefined, enabled: boolean): Entry {
  const { login } = useToken();
  const [entry, setEntry] = useState<Entry>(() => {
    const until = match && user && resumeEntry(match, user, token);
    return until ? { status: "ready", token, until } : { status: "loading" };
  });

  useEffect(() => {
    if (match && user && entry.status === "ready") saveEntry(match, user, entry.token, entry.until);
    return clearEntry;
  }, [entry, match, user]);

  useEffect(() => {
    if (!enabled || !match || !user || entry.status !== "loading") return;
    const controller = new AbortController();
    const { signal } = controller;
    matchService.prepareSession(token, match, signal).then(
      (result) => {
        if (signal.aborted) return;
        const stored = currentToken();
        if (token !== stored && result.token !== stored) return setEntry({ status: "changed" });
        if (token !== result.token) login({ token: result.token });
        setEntry({ status: "ready", token: result.token, until: result.windowEndsAt });
      },
      (err: unknown) => {
        if (signal.aborted) return;
        if (token !== currentToken()) return setEntry({ status: "changed" });
        if (isApiError(err, 409)) return setEntry({ status: "inactive" });
        setEntry({
          status: "error",
          message: getApiErrorDetail(err) ?? "Verifique a conexão e tente de novo.",
          retry: () => setEntry({ status: "loading" }),
        });
      },
    );
    return () => controller.abort();
  }, [enabled, entry, login, match, token, user]);

  return entry;
}
