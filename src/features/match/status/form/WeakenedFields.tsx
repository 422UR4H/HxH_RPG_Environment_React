import styled from "styled-components";
import type { StatusFormValues } from "../statusForm";
import { Field, FieldLabel } from "./formControls";
import NumberStepper from "./NumberStepper";

type Props = {
  values: Pick<StatusFormValues, "disadvantage" | "penalty">;
  onChange: (patch: Partial<StatusFormValues>) => void;
};

export default function WeakenedFields({ values, onChange }: Props) {
  return (
    <Pair>
      <Field>
        <FieldLabel>Desvantagem</FieldLabel>
        <NumberStepper ariaLabel="Desvantagem" min={0} max={10} value={values.disadvantage}
          onChange={(n) => onChange({ disadvantage: n ?? 0 })} />
      </Field>
      <Field>
        <FieldLabel>Penalidade</FieldLabel>
        <NumberStepper ariaLabel="Penalidade" min={0} value={values.penalty}
          onChange={(n) => onChange({ penalty: n ?? 0 })} />
      </Field>
    </Pair>
  );
}

const Pair = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px 16px;
  align-items: start;
`;
