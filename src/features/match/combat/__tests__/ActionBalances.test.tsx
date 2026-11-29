import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import ActionBalances from "../ActionBalances";
import type { BarsPayload } from "../combatMessages";

const MINUS = "−";
const bars = (over: Partial<BarsPayload> = {}): BarsPayload => ({
  seq: 1, prices: {}, provisionalPrices: {}, characters: [], order: [], ...over,
});

describe("ActionBalances", () => {
  it("shows the fractional balances with sign and one decimal", () => {
    render(
      <ActionBalances
        characterId="c1"
        bars={bars({
          characters: [
            { characterId: "c1", actionCarry: -2.5, moveCarry: 3, actionBalance: -2.5, moveBalance: 3, actionSpeeds: [], moveSpeeds: [], pendingActionSpeeds: [], pendingMoveSpeeds: [], deferredActionSpeeds: [], deferredMoveSpeeds: [] },
          ],
        })}
      />,
    );
    expect(screen.getByTestId("balance-action")).toHaveTextContent(`${MINUS}2.5`);
    expect(screen.getByTestId("balance-move")).toHaveTextContent("+3.0");
  });

  it("shows a dash without bars data", () => {
    render(<ActionBalances characterId="c1" bars={null} />);
    expect(screen.getByTestId("balance-action")).toHaveTextContent("—");
  });
});
