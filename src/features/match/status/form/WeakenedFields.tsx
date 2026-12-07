import type { StatusFormValues } from "../statusForm";
import { Field, FieldLabel, NumberStepper, ToggleButton, ToggleRow } from "./formControls";

type Props = {
  values: Pick<StatusFormValues, "disadvantage" | "penalty">;
  onChange: (patch: Partial<StatusFormValues>) => void;
};

/** "Desvantagem" (alternável) e "Penalidade" (≥ 0): o Debilitado e o Sentido prejudicado. */
export default function WeakenedFields({ values, onChange }: Props) {
  return (
    <>
      <Field>
        <FieldLabel>Desvantagem</FieldLabel>
        <ToggleRow $columns={1}>
          <ToggleButton
            $on={values.disadvantage}
            aria-pressed={values.disadvantage}
            aria-label="Desvantagem"
            onClick={() => onChange({ disadvantage: !values.disadvantage })}
          >
            {values.disadvantage ? "Ligada" : "Desligada"}
          </ToggleButton>
        </ToggleRow>
      </Field>
      <Field>
        <FieldLabel>Penalidade</FieldLabel>
        <NumberStepper
          ariaLabel="Penalidade"
          value={values.penalty}
          decrementDisabled={values.penalty <= 0}
          onDecrement={() => onChange({ penalty: Math.max(0, values.penalty - 1) })}
          onIncrement={() => onChange({ penalty: values.penalty + 1 })}
        />
      </Field>
    </>
  );
}
