import styled from "styled-components";
import type { InjuryLevel, StatusFormValues } from "../statusForm";
import { colors } from "../../../../styles/tokens";
import NumberStepper from "./NumberStepper";
import { DOMAIN_LABELS, DOMAIN_ORDER } from "./domains";
import { Field, FieldLabel, Segmented } from "./formControls";

type Props = {
  values: Pick<StatusFormValues, "injuries" | "injuryLevels">;
  onChange: (patch: Partial<StatusFormValues>) => void;
};

const LEVELS: { value: InjuryLevel; label: string }[] = [
  { value: "none", label: "Nada" },
  { value: "hurt", label: "Machucado" },
  { value: "disabled", label: "Inutilizado" },
];

/** "Como está cada parte": rótulo + segmentado por parte do corpo. */
export default function InjuriesGrid({ values, onChange }: Props) {
  return (
    <Field>
      <FieldLabel>Como está cada parte</FieldLabel>
      <Grid>
        {DOMAIN_ORDER.map((d) => (
          <Row key={d} $open={values.injuries[d] !== "none"}>
            <PartName>{DOMAIN_LABELS[d]}</PartName>
            <Segmented
              ariaLabel={DOMAIN_LABELS[d]}
              items={LEVELS}
              value={values.injuries[d]}
              onChange={(level) => onChange({ injuries: { ...values.injuries, [d]: level } })}
            />
            {values.injuries[d] !== "none" && (
              <>
                <Sub>Desvantagem</Sub>
                {values.injuries[d] === "hurt" ? (
                  <NumberStepper ariaLabel={`Desvantagem: ${DOMAIN_LABELS[d]}`} min={1} max={10} value={values.injuryLevels[d]}
                    onChange={(level) => onChange({ injuryLevels: { ...values.injuryLevels, [d]: level ?? 1 } })} />
                ) : <Note><b>{Math.max(3, values.injuryLevels[d])}</b>, se você deixar a ação passar</Note>}
              </>
            )}
          </Row>
        ))}
      </Grid>
    </Field>
  );
}

const Grid = styled.div`
  display: grid;
  gap: 8px;
`;

const Row = styled.div<{ $open: boolean }>`
  display: grid;
  grid-template-columns: 84px minmax(0, 1fr);
  align-items: center;
  gap: 6px 10px;
  margin-bottom: ${({ $open }) => $open ? 8 : 0}px;
`;

const PartName = styled.span`
  font-size: 12.5px;
  line-height: 1.2;
  color: ${colors.textMuted};
`;


const Sub = styled.span`
  font-size: 12px;
  color: ${colors.textPlaceholderStrong};
`;

const Note = styled.span`
  font-size: 13px;
  line-height: 1.3;
  color: ${colors.textMuted};
  b { color: ${colors.textPrimary}; }
`;
