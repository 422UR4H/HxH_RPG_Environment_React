import styled from "styled-components";
import type { StatusFormValues } from "../statusForm";
import FormInput from "../../../../components/ions/FormInput";
import { Field, FieldHelp, FieldLabel, ToggleButton, ToggleRow } from "./formControls";

type Props = {
  values: Pick<StatusFormValues, "conduct" | "irresistible">;
  onChange: (patch: Partial<StatusFormValues>) => void;
};

/** Compelido: a conduta imposta (até 255) e se é irresistível. */
export default function ConductFields({ values, onChange }: Props) {
  return (
    <>
      <Field>
        <FieldLabel>
          <label htmlFor="status-conduct">Conduta</label>
          <FieldHelp label="Ajuda: Conduta" text="Uma ordem curta que ele é obrigado a seguir. O sistema não impede nada: ele lembra você da conduta quando o personagem age." />
        </FieldLabel>
        <ConductInput
          id="status-conduct"
          type="text"
          placeholder="Ex.: foge quando estiver em perigo"
          maxLength={255}
          value={values.conduct}
          onChange={(e) => onChange({ conduct: e.target.value })}
        />
      </Field>
      <Field>
        <FieldLabel>Irresistível<FieldHelp label="Ajuda: Irresistível" text="O teste para resistir falha sozinho." /></FieldLabel>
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
  width: 100%;
  min-height: 38px;
  font-size: 16px;
  padding: 7px 10px;
`;
