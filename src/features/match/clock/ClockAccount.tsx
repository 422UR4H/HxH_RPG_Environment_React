import { memo, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import styled from "styled-components";
import PieceIcon from "../../../components/atoms/PieceIcon";
import { colors } from "../../../styles/tokens";
import type { FocusSubject } from "../combat/panelFocus";
import StatusTag from "../status/StatusTag";
import { Ghost, Primary } from "../status/form/ConfirmApplyStep";
import StatusLayer from "../status/form/StatusLayer";
import { accountCopy, accountRows } from "./accountModel";
import { formatTime } from "./storyTime";
import type { Account } from "./useClockAccount";

type Props = {
  account: Account;
  subjectOf: (id: string) => FocusSubject;
  onCancel: () => void;
  onConfirm: () => void;
};

function ClockAccount({ account, subjectOf, onCancel, onConfirm }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const { title, lead, note, confirm } = accountCopy(account);
  const { from, to } = account.message.payload;

  // A conta fica acima do editor ou seletor de mapa. Esc e Tab pertencem só a ela.
  useLayoutEffect(() => {
    const opener = document.activeElement;
    const buttons = root.current!.querySelectorAll("button");
    buttons[0].focus();
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onCancel();
      } else if (event.key === "Tab") {
        event.preventDefault();
        const order: HTMLElement[] = Array.from(buttons);
        const rows = list.current;
        if (rows && rows.scrollHeight > rows.clientHeight) order.unshift(rows);
        const index = order.findIndex((el) => el === document.activeElement);
        const step = event.shiftKey ? -1 : 1;
        order[(index + step + order.length) % order.length].focus();
      }
    };
    document.addEventListener("keydown", handleKey, true);
    return () => {
      document.removeEventListener("keydown", handleKey, true);
      if (opener instanceof HTMLElement) opener.focus({ preventScroll: true });
    };
  }, [onCancel]);

  return createPortal(
    <div data-clock-confirm="" style={{ display: "contents" }}>
      <StatusLayer asSheet={false} width={460} label={title}>
        <Root ref={root}>
          <div>
            <Title>{title}</Title>
            <Span>{formatTime(from)} <i>→</i> {formatTime(to)}</Span>
          </div>
          {account.stale && <Warn role="status">Algo mudou na mesa. Esta é a conta nova.</Warn>}
          <Lead>{lead}</Lead>
          <ListBox>
            <List ref={list} role="list" tabIndex={-1}>
              {accountRows(account).map((row) => {
                const subject = subjectOf(row.characterId);
                const loss = "hpLost" in row;
                const amount = loss ? row.hpLost : row.hpRefund;
                return (
                  <Item key={row.characterId} role="listitem">
                    <Piece>
                      <PieceIcon avatarUrl={subject.kind === "character" ? subject.avatarUrl : undefined} shadow={false} />
                    </Piece>
                    <Who>
                      <Name>{subject.name}</Name>
                      {loss && row.dies && <Dies>{amount === 0 ? "Morre de frio" : "Morre"}</Dies>}
                      {!loss && row.revives && <Lives>Volta a viver</Lives>}
                    </Who>
                    {amount > 0 && (
                      <Hp>
                        <b>{loss ? "−" : "+"}{amount} de Vida</b>
                        {row.hp != null && row.maxHp != null && (
                          <span>fica com {String(row.hp).replace("-", "−")} de {row.maxHp}</span>
                        )}
                      </Hp>
                    )}
                    {loss && row.endingEffects.length > 0 && (
                      <Ends role="list">
                        Sai {row.endingEffects.map((effect) => (
                          <StatusTag key={effect.id} effect={{ ...effect, params: {}, appliedAt: "" }} />
                        ))}
                      </Ends>
                    )}
                  </Item>
                );
              })}
            </List>
          </ListBox>
          {note && <Note>{note}</Note>}
          <Foot>
            <Ghost type="button" onClick={onCancel}>Cancelar</Ghost>
            <Ok type="button" onClick={onConfirm}>{confirm}</Ok>
          </Foot>
        </Root>
      </StatusLayer>
    </div>,
    document.body,
  );
}

export default memo(ClockAccount);

const Root = styled.div`display: flex; flex-direction: column; gap: 12px; padding: 16px; min-height: 0;`;

const Title = styled.h2`margin: 0; font-size: 18px; font-weight: 700; line-height: 1.25;`;

const Span = styled.p`
  margin: 4px 0 0;
  font-size: 15px;
  font-variant-numeric: tabular-nums;
  color: ${colors.textMuted};
  i { margin: 0 4px; font-style: normal; }
`;

const Lead = styled.p`margin: 0; font-size: 13px; line-height: 1.4; color: ${colors.textMuted};`;

const ListBox = styled.div`
  display: flex;
  min-height: 0;
  overflow: hidden;
  border: 1px solid ${colors.borderInput};
  border-radius: 10px;
  background: ${colors.surfaceRecessed};
`;

const List = styled.div`
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow-y: auto;
  padding: 0 12px;
  &:focus-visible { outline-offset: -3px; }
`;

const Item = styled.div`
  display: grid;
  grid-template-columns: 40px minmax(0, 1fr) auto;
  align-items: center;
  gap: 0 10px;
  padding: 10px 0;
  flex: none;
  & + & { border-top: 1px solid ${colors.borderInput}; }
`;

const Piece = styled.span`display: block; width: 40px; height: 40px;`;

const Who = styled.div`display: flex; flex-direction: column; align-items: flex-start; gap: 4px; min-width: 0;`;

const Name = styled.span`font-size: 14.5px; font-weight: 600; line-height: 1.2;`;

const Dies = styled.span`font-size: 13.5px; font-weight: 700; color: ${colors.feedbackDangerText};`;

const Lives = styled.span`font-size: 13.5px; font-weight: 700; color: ${colors.textPrimary};`;

const Ends = styled.div`
  grid-column: 2 / -1;
  margin-top: 5px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px;
  font-size: 12.5px;
  color: ${colors.textMuted};
  > * { color: ${colors.textPrimary}; }
`;

const Hp = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 3px;
  font-variant-numeric: tabular-nums;
  b { font-size: 14.5px; font-weight: 700; }
  span { font-size: 12.5px; color: ${colors.textMuted}; }
`;

const Note = styled.p`margin: 0; font-size: 12.5px; line-height: 1.4; color: ${colors.textMuted};`;

const Warn = styled.p`
  margin: 0;
  padding: 9px 12px;
  border-radius: 6px;
  border: 1px solid ${colors.feedbackWarningBorder};
  background: ${colors.feedbackWarningBg};
  font-size: 13px;
`;

const Foot = styled.div`display: flex; justify-content: flex-end; gap: 8px;`;

const Ok = styled(Primary)`flex: none;`;
