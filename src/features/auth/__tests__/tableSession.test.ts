import { expect, it, vi } from "vitest";
import { clearEntry, resumeEntry, saveEntry } from "../tableSession";

it("keeps the tab's original window when another table renews the same login", () => {
  const now = Math.floor(Date.now() / 1000);
  const origin = now - 7 * 86400;
  const until = new Date((now + 3600) * 1000).toISOString();
  const token = (auth_time: number, exp: number) =>
    `header.${btoa(JSON.stringify({ auth_time, exp }))}.sig${exp}`;
  vi.stubGlobal("performance", { getEntriesByType: () => [{ type: "reload" }] });
  try {
    saveEntry("table", "user", token(origin, now + 3600), until);
    expect(resumeEntry("table", "user", token(origin, now + 7200))).toBe(until);
    expect(resumeEntry("table", "user", token(origin + 1, now + 7200))).toBeNull();
    expect(resumeEntry("table", "user", token(origin, now + 300))).toBeNull();
  } finally {
    vi.unstubAllGlobals();
    clearEntry();
  }
});
