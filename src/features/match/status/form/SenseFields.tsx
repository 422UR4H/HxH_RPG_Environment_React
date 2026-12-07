import type { Face, StatusFormValues } from "../statusForm";
import WeakenedFields from "./WeakenedFields";
import { Field, FieldLabel, Segmented, ToggleButton, ToggleRow } from "./formControls";

type Props = {
  values: Pick<StatusFormValues, "sense" | "level" | "disadvantage" | "penalty" | "faces">;
  onChange: (patch: Partial<StatusFormValues>) => void;
};

const FACES: { value: Face; label: string }[] = [
  { value: "touch", label: "Toque" },
  { value: "balance", label: "Equilíbrio" },
  { value: "preemption", label: "Preempção" },
];

/** Sentido: nível; prejudicado pesa (desvantagem/penalidade), anulado não; Tato escolhe as faces. */
export default function SenseFields({ values, onChange }: Props) {
  const toggleFace = (f: Face) => {
    const next = values.faces.includes(f) ? values.faces.filter((x) => x !== f) : [...values.faces, f];
    onChange({ faces: FACES.map((x) => x.value).filter((x) => next.includes(x)) });
  };
  return (
    <>
      <Field>
        <FieldLabel>Nível</FieldLabel>
        <Segmented
          ariaLabel="Nível"
          value={values.level}
          onChange={(level) => onChange({ level })}
          items={[{ value: "impaired", label: "Prejudicado" }, { value: "nullified", label: "Anulado" }]}
        />
      </Field>
      {values.level === "impaired" && <WeakenedFields values={values} onChange={onChange} />}
      {values.sense === "tact" && (
        <Field>
          <FieldLabel>Faces</FieldLabel>
          <ToggleRow $columns={3}>
            {FACES.map((f) => (
              <ToggleButton key={f.value} $on={values.faces.includes(f.value)} aria-pressed={values.faces.includes(f.value)} onClick={() => toggleFace(f.value)}>
                {f.label}
              </ToggleButton>
            ))}
          </ToggleRow>
        </Field>
      )}
    </>
  );
}
