import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// O jsdom não avalia media query: confere o texto da regra do celular deitado.
describe("StatusLayer sheet on the landscape phone", () => {
  const src = readFileSync("src/features/match/status/form/StatusLayer.tsx", "utf8");
  it("leaves the rail column free (left = RAIL_WIDTH, bottom 0) for the sheet and the scrim", () => {
    expect(src).toMatch(/media\.landscapePhone\} \{\s*left: \$\{RAIL_WIDTH\}px;\s*bottom: 0;/);
    expect(src).toMatch(/SHEET_SCRIM_Z_INDEX\};[\s\S]*?media\.landscapePhone\} \{\s*left: \$\{RAIL_WIDTH\}px;/);
  });
});
