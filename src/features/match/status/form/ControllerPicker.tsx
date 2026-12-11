import styled from "styled-components";
import type { CharacterRow } from "./characterRow";
import CharacterRowCard from "./CharacterRowCard";
import { Field, FieldLabel, OptionalNote } from "./formControls";

type Props = {
  rows: readonly CharacterRow[];
  value: string | undefined;
  onChange: (characterId: string | undefined) => void;
};

/** R7 — "Quem controla (opcional)": escolha única; tocar de novo desmarca. Pode ser o próprio alvo. */
export default function ControllerPicker({ rows, value, onChange }: Props) {
  return (
    <Field>
      <FieldLabel>
        Quem controla <OptionalNote>(opcional)</OptionalNote>
      </FieldLabel>
      <List role="radiogroup" aria-label="Quem controla">
        {rows.map((row) => {
          const selected = row.characterId === value;
          return (
            <Pick
              key={row.characterId}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={`${row.name}, ${row.className}`}
              onClick={() => onChange(selected ? undefined : row.characterId)}
            >
              <CharacterRowCard row={row} selected={selected} />
            </Pick>
          );
        })}
      </List>
    </Field>
  );
}

const List = styled.div`
  display: flex;
  flex-direction: column;
  gap: 7px;
`;

const Pick = styled.button`
  display: block;
  padding: 0;
  border: 0;
  background: none;
  text-align: left;
  cursor: pointer;
`;
