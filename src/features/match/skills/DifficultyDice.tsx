import { diceTerms, SIDES } from "./diceTerms";
import { touchArea } from "../../../styles/touchArea";
import { Fragment } from "react";
import styled from "styled-components";
import usePointerVerb from "../../../hooks/usePointerVerb";
import { alpha, colors } from "../../../styles/tokens";
import { FieldLabel, OptionalNote } from "../status/form/formControls";
import NumberStepper from "../status/form/NumberStepper";

const LIMIT = 8;
const SHAPE: Record<number, string> = {
  4: "20,3 38,35 2,35",
  6: "5,5 35,5 35,35 5,35",
  8: "20,1 38,20 20,39 2,20",
  10: "20,1 38,16 33,30 20,39 7,30 2,16",
  12: "20,1 34,6 39,20 34,34 20,39 6,34 1,20 6,6",
  20: "20,1 37,10.5 37,29.5 20,39 3,29.5 3,10.5",
};

type Difficulty = { dice?: number[]; rolled?: number[]; value?: number };

function DieShape({ side, face }: { side: number; face?: number }) {
  return (
    <Shape>
      <svg viewBox="0 0 40 40" aria-hidden><polygon points={SHAPE[side]} /></svg>
      <b data-tri={side === 4 || undefined}>{face}</b>
    </Shape>
  );
}

/** Só uma mudança na mesa descarta o resultado, inclusive quando veio rolado do servidor. */
export default function DifficultyDice({ difficulty, onChange }: {
  difficulty: Difficulty;
  onChange: (difficulty: Difficulty) => void;
}) {
  const { dice = [], rolled, value } = difficulty;
  const pointer = usePointerVerb();
  const full = dice.length >= LIMIT;
  const roll = () => {
    const faces = dice.map((side) => 1 + Math.floor(Math.random() * side));
    onChange({ dice, rolled: faces, value: faces.reduce((sum, n) => sum + n, 0) });
  };
  return (
    <>
      <DiceRow>
        {SIDES.map((side) => (
          <Die key={side} type="button" disabled={full} aria-label={`Pôr um D${side}`}
            onClick={() => onChange({ dice: [...dice, side].sort((a, b) => a - b) })}>
            <DieShape side={side} /><span>D{side}</span>
          </Die>
        ))}
      </DiceRow>
      <TableBox>
        {!dice.length ? (
          <Empty>{pointer} nos dados para juntar até {LIMIT}. Sem dados, a CD fica para depois.</Empty>
        ) : (
          <>
            <TableDice>
              {dice.map((d, i) => (
                <TableDie key={i} type="button" $done={!!rolled} aria-label={`Tirar o D${d}`}
                  onClick={() => onChange({ dice: dice.filter((_, k) => k !== i) })}>
                  <DieShape side={d} face={rolled?.[i]} /><small>D{d}</small>
                </TableDie>
              ))}
            </TableDice>
            <TableFoot>
              <Formula>
                {diceTerms(dice).map((term, i, list) => (
                  <Fragment key={term}><span>{term}{i < list.length - 1 && " +"}</span>{" "}</Fragment>
                ))}
                {full && <OptionalNote>(limite de {LIMIT})</OptionalNote>}
              </Formula>
              <Acts>
                <Clear type="button" onClick={() => onChange({})}>Limpar</Clear>
                <Roll type="button" onClick={roll}>{rolled ? "Rolar de novo" : "Rolar"}</Roll>
              </Acts>
            </TableFoot>
          </>
        )}
      </TableBox>
      {rolled && (
        <Result>
          <FieldLabel>CD <OptionalNote>(o resultado que saiu nos dados; ajuste se quiser)</OptionalNote></FieldLabel>
          <NumberStepper ariaLabel="CD" value={value} min={0} max={999}
            onChange={(next) => onChange({ ...difficulty, value: next ?? value })} />
        </Result>
      )}
    </>
  );
}

const Result = styled.div`margin-top: 6px;`;
const DiceRow = styled.div`
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 6px;
`;

const Shape = styled.span`
  position: relative;
  display: inline-grid;
  place-items: center;
  svg { grid-area: 1/1; width: 100%; height: 100%; overflow: visible; }
  polygon { fill: ${alpha(colors.surfaceDeep, 0.5)}; stroke: currentColor; stroke-width: 2; stroke-linejoin: round; }
  b { grid-area: 1/1; position: relative; font-size: 15px; line-height: 1; color: ${colors.textPrimary}; }
  b[data-tri] { top: 5px; font-size: 13px; }
`;

const Die = styled.button`
  ${touchArea}
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  min-height: 46px;
  padding: 0;
  border-radius: 8px;
  border: 1px solid ${colors.borderInput};
  background: ${colors.surfaceInputHover};
  color: ${colors.textPrimary};
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  &:disabled { background: ${colors.surfaceDisabled}; color: ${colors.textDisabledOnDark}; cursor: not-allowed; }
  ${Shape} { width: 22px; height: 22px; }
`;

const TableBox = styled.div`
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 6px;
  container-type: inline-size;
  min-height: 64px;
  margin-top: 6px;
  padding: 6px 10px 8px;
  box-sizing: border-box;
  border-radius: 8px;
  background: ${colors.surfaceRecessed};
`;
const Empty = styled.span`
  font-size: 12.5px;
  color: ${colors.textPlaceholderStrong};
  text-align: center;
  text-wrap: balance;
`;

const TableDice = styled.div`
  display: grid;
  grid-template-columns: repeat(${LIMIT}, minmax(0, 60px));
  justify-content: space-between;
  column-gap: clamp(6px, 2cqi, 12px);
`;
const TableDie = styled.button<{ $done: boolean }>`
  ${touchArea}
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 0;
  border: 0;
  background: none;
  color: ${({ $done }) => $done ? colors.actionCurrent : colors.textPlaceholderStrong};
  cursor: pointer;
  min-width: 0;
  container-type: inline-size;
  ${Shape} { width: 100%; aspect-ratio: 1; }
  ${Shape} b { font-size: 40cqi; }
  ${Shape} b[data-tri] { font-size: 36cqi; top: 14cqi; }
  small { font-size: 10.5px; color: ${colors.textMuted}; }
`;
const TableFoot = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
`;
const Acts = styled.span`display: flex; gap: 8px; margin-left: auto;`;
const Formula = styled.span`
  margin-right: auto;
  font-size: 13.5px;
  font-weight: 600;
  color: ${colors.textPrimary};
  line-height: 1.35;
  > span { white-space: nowrap; }
`;
const Clear = styled.button`
  ${touchArea}
  min-height: 36px;
  padding: 0 12px;
  border: 1px solid ${colors.borderInput};
  border-radius: 8px;
  background: none;
  color: ${colors.textPrimary};
  font-size: 13px;
  cursor: pointer;
`;
const Roll = styled(Clear)`
  padding: 0 14px;
  border: 0;
  background: ${colors.brandAccent};
  font-weight: 700;
`;
