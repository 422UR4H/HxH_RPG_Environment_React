import { touchArea } from "../../../../styles/touchArea";
import styled from "styled-components";
import arrow from "../../../../assets/icons/arrowheadDown.svg";
import { colors } from "../../../../styles/tokens";
import { subjectLabel } from "../../skills/skillSubjects";
import type { StatusFormValues } from "../statusForm";
import { Field, FieldLabel, Segmented } from "./formControls";
import IntensityStepper from "./IntensityStepper";

export const FACES = [
  { value: "touch", label: "Toque" },
  { value: "balance", label: "Equilíbrio" },
  { value: "preemption", label: "Preempção" },
] as const;
export default function ExitFields({ values, onChange, openTest }: {
  values: StatusFormValues;
  onChange: (patch: Partial<StatusFormValues>) => void;
  openTest: (button: HTMLButtonElement) => void;
}) {
  const { exit, recoveryTest } = values;
  const test = subjectLabel(recoveryTest);
  return (
    <Stack>
      <Field>
        <FieldLabel>Como sai</FieldLabel>
        <Segmented ariaLabel="Como sai" value={exit} onChange={(exit) => onChange({ exit })}
          items={[{ value: "cause", label: "Fim da causa" }, { value: "recovery", label: "Com testes" }, { value: "treatment", label: "Com tratamento" }]} />
      </Field>
      {exit === "recovery" && (
        <Pair>
          <IntensityStepper allowUndefined test={test} value={values.points} onChange={(points) => onChange({ points })} />
          <TestStack>
            <Field>
              <FieldLabel>Teste</FieldLabel>
              <Skill type="button" aria-haspopup="dialog" aria-label={`Teste: ${test}`} onClick={(e) => openTest(e.currentTarget)}>
                {test}
              </Skill>
            </Field>
            {recoveryTest.skill === "Tact" && (
              <Field>
                <FieldLabel>De que jeito</FieldLabel>
                <Segmented ariaLabel="De que jeito" items={FACES} value={recoveryTest.face ?? "touch"}
                  onChange={(face) => onChange({ recoveryTest: { skill: "Tact", face } })} />
              </Field>
            )}
          </TestStack>
        </Pair>
      )}
    </Stack>
  );
}

const Stack = styled.div`display: flex; flex-direction: column; gap: 10px;`;
const TestStack = styled(Stack)`gap: 14px;`;
const Pair = styled.div`
  display: grid;
  grid-template-columns: repeat(2,minmax(0,1fr));
  gap: 14px 16px;
  align-items: start;
  @media (max-width: 609px) { grid-template-columns: minmax(0,1fr); }
  @container (max-width: 409px) { grid-template-columns: minmax(0,1fr); }
`;
const Skill = styled.button`
  ${touchArea}
  width: 100%;
  box-sizing: border-box;
  height: 40px;
  padding: 0 50px 0 12px;
  border-radius: 8px;
  border: 1px solid ${colors.borderInput};
  background: ${colors.surfaceInput};
  color: ${colors.textPrimary};
  font-size: 15px;
  display: flex;
  align-items: center;
  text-align: left;
  cursor: pointer;
  &::after {
    content: "";
    position: absolute;
    right: 10px;
    top: 50%;
    width: 36px;
    height: 27px;
    translate: 0 -50%;
    background: url("${arrow}") center/contain no-repeat;
    pointer-events: none;
  }
`;
