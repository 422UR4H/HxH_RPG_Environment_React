import styled from "styled-components";
import type { InjuryLevel, StatusFormValues } from "../statusForm";
import { colors } from "../../../../styles/tokens";
import { DOMAIN_LABELS, DOMAIN_ORDER } from "./domains";
import { Field, FieldLabel, Segmented } from "./formControls";

type Props = {
  values: Pick<StatusFormValues, "injuries">;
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
          <Row key={d}>
            <PartName>{DOMAIN_LABELS[d]}</PartName>
            <Segmented
              ariaLabel={DOMAIN_LABELS[d]}
              items={LEVELS}
              value={values.injuries[d]}
              onChange={(level) => onChange({ injuries: { ...values.injuries, [d]: level } })}
            />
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

const Row = styled.div`
  display: grid;
  grid-template-columns: 90px 1fr;
  align-items: center;
  gap: 10px;
`;

const PartName = styled.span`
  font-size: 12.5px;
  line-height: 1.2;
  color: ${colors.textMuted};
`;
