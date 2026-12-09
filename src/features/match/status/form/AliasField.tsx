import { useEffect, useRef, useState } from "react";
import styled from "styled-components";
import ExpandButton from "../../../../components/ions/ExpandButton";
import FormInput from "../../../../components/ions/FormInput";
import useFinePointer from "../../../../hooks/useFinePointer";
import { iconButtonFx } from "../../../../styles/iconButtonFx";
import { colors } from "../../../../styles/tokens";
import { Field, FieldLabel, OptionalNote } from "./formControls";

/** R11: o mestre sem mouse que já digitou um apelido encontra o campo aberto da próxima vez. */
export const ALIAS_TYPING_KEY = "statusAliasTyping";

const readTyping = (): boolean => {
  try { return localStorage.getItem(ALIAS_TYPING_KEY) === "1"; } catch { return false; }
};

type Props = { alias: string; suggestions: readonly string[]; onChange: (alias: string) => void };

/** "Apelido do status": pílulas de sugestão + campo (que no toque começa fechado atrás de "Digitar"). */
export default function AliasField({ alias, suggestions, onChange }: Props) {
  const hasMouse = useFinePointer();
  const [tapped, setTapped] = useState(() => readTyping() || alias !== "");
  const open = hasMouse || tapped;
  const inputRef = useRef<HTMLInputElement>(null);
  // Só o toque em "Digitar" foca o campo; aberto pela memória (R11) ou pelo mouse, não rouba o foco.
  const focusOnOpen = useRef(false);
  useEffect(() => {
    if (open && focusOnOpen.current) {
      focusOnOpen.current = false;
      inputRef.current?.focus();
    }
  }, [open]);

  const openField = () => {
    focusOnOpen.current = true;
    setTapped(true);
    try { localStorage.setItem(ALIAS_TYPING_KEY, "1"); } catch { /* sem storage: só não lembra */ }
  };

  return (
    <AliasBox>
      <FieldLabel>
        Apelido do status <OptionalNote>(opcional)</OptionalNote>
      </FieldLabel>
      {/* Irmão do rótulo (não filho): na grade da edição ele vai para a coluna do controle. */}
      {!open && (
        <TypeButton type="button" data-alias-toggle onClick={openField}>
          Digitar
          <ExpandButton isExpanded={false} />
        </TypeButton>
      )}
      {open && (
        <AliasInput
          ref={inputRef}
          type="text"
          aria-label="Apelido do status"
          maxLength={60}
          value={alias}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
      {suggestions.length > 0 && (
        <Chips>
          {suggestions.map((s) => (
            <Chip key={s} type="button" $on={alias === s} aria-pressed={alias === s} onClick={() => onChange(alias === s ? "" : s)}>
              {s}
            </Chip>
          ))}
        </Chips>
      )}
    </AliasBox>
  );
}

// Rótulo e "Digitar" dividem a primeira linha: o rótulo (que quebra, e o "(opcional)" desce) ocupa o que sobra e
// o botão fica à direita, na própria linha, sem nunca cobrir texto (ex.: ~200 px de coluna ao lado da Intensidade).
// Na grade da janela de edição (StatusFormFields) estas regras perdem para as de lá: rótulo | controle.
const AliasBox = styled(Field)`
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: start;
  column-gap: 8px;

  > * { grid-column: 1 / -1; }
  > ${FieldLabel} { grid-column: 1; flex-wrap: wrap; }
  > [data-alias-toggle] { grid-column: 2; grid-row: 1; }
`;

const AliasInput = styled(FormInput)`
  width: 100%;
  min-height: 34px;
  padding: 7px 10px;
  margin-bottom: 7px;
`;

// Seta maior que a linha, alinhada ao texto, sem crescer a linha (padrão do JointProficiencyCard).
const TypeButton = styled.button`
  height: 18px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0;
  border: 0;
  background: none;
  color: ${colors.textPrimary};
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0;
  text-transform: none;
  cursor: pointer;
  ${iconButtonFx(1.15)}

  img {
    width: 1.8em;
    min-width: 26px;
    margin-block: -0.35em;
  }
`;

// Linha cheia encosta nos dois lados (as pílulas crescem); a última, incompleta, fica no tamanho natural à esquerda.
const Chips = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 6px;

  &::after { content: ""; flex: 1000 1 0; }
`;

const Chip = styled.button<{ $on: boolean }>`
  flex: 1 1 auto;
  text-align: center;
  padding: 5px 11px;
  border: 1px solid ${({ $on }) => ($on ? colors.actionConfirm : colors.borderInput)};
  border-radius: 14px;
  background: ${({ $on }) => ($on ? colors.brandAccent : "transparent")};
  color: ${({ $on }) => ($on ? colors.textPrimary : colors.textMuted)};
  font-size: 12.5px;
  cursor: pointer;
`;
