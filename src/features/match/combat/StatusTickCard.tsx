import { useState, type ReactNode } from "react";
import styled, { css } from "styled-components";
import ExpandButton from "../../../components/ions/ExpandButton";
import { colors } from "../../../styles/tokens";
import { touchArea } from "../../../styles/touchArea";
import { statusColor, statusIcon, statusLabel } from "../status/statusCatalog";
import type { Revealable } from "./historyLines";
import type { TickLine } from "./historyTicks";

function Tests({ list }: { list: string[] }) {
  const [open, setOpen] = useState(false);
  if (list.length === 1) return <SingleTest>{list[0]}</SingleTest>;
  return (
    <>
      <More type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
        {list.length} testes
        <ExpandButton isExpanded={open} />
      </More>
      {open && <TestList>{list.map((text, i) => <li key={i}>{text}</li>)}</TestList>}
    </>
  );
}

export default function StatusTickCard({ line, renderReveal }: {
  line: TickLine;
  renderReveal: (change: Revealable) => ReactNode;
}) {
  const { refunded } = line;
  return (
    <>
      <Head>{line.text}</Head>
      {line.people.map((who) => (
        <Person key={who.characterId}>
          <Row>
            <Name>{who.name}</Name>
            {!!who.hpLost && <Hp $refunded={refunded}>−{who.hpLost} de Vida</Hp>}
          </Row>
          {who.died && <Dead $reversed={who.deathReversed}>Morreu</Dead>}
          {who.changes.map((change) => {
            const { effect, text, note } = change;
            const Icon = statusIcon(effect);
            return (
              <Line key={effect.id}>
                <Icon aria-hidden style={{ color: statusColor(effect) }} />
                <span>
                  <b>{statusLabel(effect)}</b> {text}
                  {note && <small> · {note}</small>}
                  {renderReveal(change)}
                </span>
              </Line>
            );
          })}
          {who.tests.length > 0 && <Tests list={who.tests} />}
        </Person>
      ))}
      {refunded && <Refund>O mestre devolveu a Vida.</Refund>}
    </>
  );
}

const Head = styled.div`
  font-size: 11px;
  color: ${colors.textMuted};
`;

const Person = styled.div`
  margin-top: 5px;
  padding-top: 5px;
  border-top: 1px solid ${colors.overlayHighlight};
`;

const Row = styled.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 0 8px;
`;

const Name = styled.span`
  font-weight: 600;
`;

const Hp = styled.span<{ $refunded: boolean }>`
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  ${({ $refunded }) => $refunded && "text-decoration: line-through;"}
`;

const Dead = styled.div<{ $reversed?: boolean }>`
  font-weight: 700;
  ${({ $reversed }) => $reversed ? "text-decoration: line-through;" : css`color: ${colors.feedbackDangerText};`}
`;

const Line = styled.div`
  display: flex;
  gap: 5px;
  margin-top: 2px;
  b { font-weight: 500; }
  svg { flex: none; width: 14px; height: 14px; margin-top: 1px; }
  small { font-size: 11px; color: ${colors.textMuted}; }
`;

const More = styled.button`
  ${touchArea}
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  min-height: 28px;
  margin: 2px 0 -5px;
  padding: 0;
  border: 0;
  background: none;
  color: ${colors.textMuted};
  font-size: 11px;
  cursor: pointer;
  img { width: 26px; height: 20px; }
`;

const SingleTest = styled(Head)`
  margin-top: 2px;
`;

const TestList = styled.ul`
  list-style: none;
  margin: 4px 0 0;
  padding: 0;
  font-size: 11px;
  color: ${colors.textMuted};
  li + li { margin-top: 2px; }
`;

const Refund = styled.div`
  margin-top: 5px;
  font-size: 11px;
`;
