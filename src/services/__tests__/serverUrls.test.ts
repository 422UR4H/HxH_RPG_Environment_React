import { describe, expect, it } from "vitest";
import { resolveApiUrl, resolveWsUrl } from "../serverUrls";

describe("serverUrls", () => {
  it("prefers the env value when set", () => {
    expect(resolveApiUrl("https://api.x", "192.168.3.38")).toBe("https://api.x");
    expect(resolveWsUrl("wss://ws.x", "192.168.3.38")).toBe("wss://ws.x");
  });

  it("falls back to the page hostname on empty or undefined env", () => {
    expect(resolveApiUrl("", "localhost")).toBe("http://localhost:5000");
    expect(resolveWsUrl(undefined, "localhost")).toBe("ws://localhost:8081");
  });

  it("builds LAN urls from the page hostname", () => {
    expect(resolveApiUrl(undefined, "192.168.3.38")).toBe("http://192.168.3.38:5000");
    expect(resolveWsUrl("", "192.168.3.38")).toBe("ws://192.168.3.38:8081");
  });
});
