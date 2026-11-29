import styled from "styled-components";
import { colors } from "../../../styles/tokens";
import type { BarsPayload } from "./combatMessages";

const signed = (n: number) => `${n >= 0 ? "+" : "−"}${Math.abs(n).toFixed(1)}`;

/**
 * O saldo das barras do personagem. É ao vivo (muda a cada ação que fecha, não só no fim do
 * round) e fracionário — uma casa, nunca arredondado — e atravessa rounds como crédito ou
 * dívida (`barra-de-acao.md`).
 */
export default function ActionBalances({
  bars,
  characterId,
}: {
  bars: BarsPayload | null;
  characterId: string;
}) {
  const character = bars?.characters.find((c) => c.characterId === characterId) ?? null;

  return (
    <Balances>
      <Label>Saldo</Label>
      <Balance data-testid="balance-action" title="Barra de ação">
        ⚔ {character ? signed(character.actionBalance) : "—"}
      </Balance>
      <Balance data-testid="balance-move" title="Barra de movimento">
        ➜ {character ? signed(character.moveBalance) : "—"}
      </Balance>
    </Balances>
  );
}

const Balances = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  color: ${colors.textPrimary};
  font-size: 12px;
`;

const Label = styled.span`
  width: 40px;
  flex-shrink: 0;
  color: ${colors.textPlaceholderStrong};
`;

const Balance = styled.span`
  font-variant-numeric: tabular-nums;
`;
