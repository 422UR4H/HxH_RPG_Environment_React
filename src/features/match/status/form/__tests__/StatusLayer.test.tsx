import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// O jsdom não avalia media query: confere o texto da regra do celular deitado.
describe("status sheet frame on the landscape phone", () => {
  const src = readFileSync("src/features/match/status/form/sheetFrame.ts", "utf8");
  it("stops under the top bar (max-height leaves TOP_BAR_HEIGHT + room for the X)", () => {
    expect(src).toMatch(/max-height: calc\(100% - \$\{TOP_BAR_HEIGHT \+ SHEET_TOP_ROOM\}px\)/);
  });

  it("leaves the rail column free (left = RAIL_WIDTH, bottom 0) for the sheet and the scrim", () => {
    expect(src).toMatch(/media\.landscapePhone\} \{\s*left: \$\{RAIL_WIDTH\}px;\s*bottom: 0;/);
    const layer = readFileSync("src/features/match/status/form/StatusLayer.tsx", "utf8");
    expect(layer).toMatch(/SHEET_SCRIM_Z_INDEX\};[\s\S]*?media\.landscapePhone\} \{\s*left: \$\{RAIL_WIDTH\}px;/);
  });
});

describe("status sheet frame standing up", () => {
  const src = readFileSync("src/features/match/status/form/sheetFrame.ts", "utf8");
  it("grows up to just under the top bar, above the bottom navigation", () => {
    expect(src).toMatch(/max-height: calc\(100% - \$\{RAIL_BAR_HEIGHT \+ TOP_BAR_HEIGHT \+ SHEET_TOP_ROOM\}px\)/);
  });
});
