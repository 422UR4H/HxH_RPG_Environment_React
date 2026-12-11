import styled from "styled-components";
import type { StatusFormValues } from "../statusForm";
import FormInput from "../../../../components/ions/FormInput";
import { Field, FieldLabel, ToggleButton, ToggleRow } from "./formControls";

type Props = {
  values: Pick<StatusFormValues, "conduct" | "irresistible">;
  onChange: (patch: Partial<StatusFormValues>) => void;
};

/** Compelido: a conduta imposta (até 255) e se é irresistível. */
export default function ConductFields({ values, onChange }: Props) {
  return (
    <>
      <Field>
        <FieldLabel as="label" htmlFor="status-conduct">Conduta</FieldLabel>
        <ConductInput
          id="status-conduct"
          type="text"
          maxLength={255}
          value={values.conduct}
          onChange={(e) => onChange({ conduct: e.target.value })}
        />
      </Field>
      <Field>
        <FieldLabel>Irresistível</FieldLabel>
        <ToggleRow $columns={1}>
          <ToggleButton
            $on={values.irresistible}
            aria-pressed={values.irresistible}
            aria-label="Irresistível"
            onClick={() => onChange({ irresistible: !values.irresistible })}
          >
            {values.irresistible ? "Sim" : "Não"}
          </ToggleButton>
        </ToggleRow>
      </Field>
    </>
  );
}

const ConductInput = styled(FormInput)`
  min-height: 34px;
  padding: 7px 10px;
`;
