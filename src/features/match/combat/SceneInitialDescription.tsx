import styled from "styled-components";
import { colors } from "../../../styles/tokens";
import { ChoiceLabel } from "./choiceStyles";

export function SceneInitialDescription({
  id,
  value,
  onChange,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <Field>
      <ChoiceLabel as="label" htmlFor={id}>
        Descrição inicial
      </ChoiceLabel>
      <DescInput id={id} value={value} onChange={(e) => onChange(e.target.value)} />
    </Field>
  );
}

const Field = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
`;

const DescInput = styled.input`
  background: ${colors.surfaceInput};
  color: ${colors.textPrimary};
  border: 1px solid ${colors.surfaceInputHover};
  border-radius: 8px;
  font-size: 14px;
  min-height: 40px;
  padding: 0 10px;
`;
