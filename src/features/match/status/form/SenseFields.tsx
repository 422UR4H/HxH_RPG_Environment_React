import styled from "styled-components";
import { colors } from "../../../../styles/tokens";
import { joinPt } from "../../../../utils/joinPt";
import { SENSE_NAMES } from "../statusFormCatalog";
import { FACES } from "./RecoveryTest";
import type { Face, StatusFormValues } from "../statusForm";
import WeakenedFields from "./WeakenedFields";
import { Field, FieldLabel, Segmented, ToggleButton, ToggleRow } from "./formControls";

type Props = {
  values: Pick<StatusFormValues, "sense" | "level" | "disadvantage" | "penalty" | "faces">;
  onChange: (patch: Partial<StatusFormValues>) => void;
};

const Fixed = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 9px 12px;
  border-radius: 8px;
  background: ${colors.surfaceRecessed};
  font-size: 13px;
  line-height: 1.35;
  color: ${colors.textMuted};
  b { font-weight: 600; color: ${colors.textPrimary}; }
`;

/** Sentido: nível; prejudicado pesa (desvantagem/penalidade), anulado não; Tato escolhe as faces. */
export default function SenseFields({ values, onChange }: Props) {
  const faces = FACES.filter((f) => values.faces.includes(f.value)).map((f) => f.label.toLowerCase());
  const balance = values.sense === "tact" && values.faces.includes("balance");
  const subject = values.sense === "tact" && faces.length ? joinPt(faces) : SENSE_NAMES[values.sense ?? "tact"].toLowerCase();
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
      {values.level === "impaired" ? <WeakenedFields values={values} onChange={onChange} /> : (
        <Field>
          <FieldLabel>Peso nos testes</FieldLabel>
          <Fixed>
            <span>Testes de {subject}: <b>falham sozinhos</b>.</span>
            {(values.sense === "vision" || balance) && (
              <span>{balance ? "Ataque, defesa, esquiva e movimento" : "Ataque, defesa e esquiva"}: <b>1 de desvantagem</b>.</span>
            )}
          </Fixed>
        </Field>
      )}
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
