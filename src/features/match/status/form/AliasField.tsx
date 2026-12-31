import { touchArea } from "../../../../styles/touchArea";
import { useEffect, useId, useRef, useState } from "react";
import styled from "styled-components";
import ExpandButton from "../../../../components/ions/ExpandButton";
import FormInput from "../../../../components/ions/FormInput";
import useFinePointer from "../../../../hooks/useFinePointer";
import { iconButtonFx } from "../../../../styles/iconButtonFx";
import { colors } from "../../../../styles/tokens";
import { STATUS_TITLE_FONT_SIZE } from "./StatusSheetHeader";
import { Field, FieldLabel, HelpLine, OptionalNote } from "./formControls";

/**
 * Chave da antiga memória do "Digitar" (R11, removida): o campo voltava aberto em toda tela nova. Apagamos uma vez,
 * ao carregar o módulo, de quem já a tinha gravada.
 */
const LEGACY_ALIAS_TYPING_KEY = "statusAliasTyping";
try { localStorage.removeItem(LEGACY_ALIAS_TYPING_KEY); } catch { /* sem storage: nada a limpar */ }

type Props = { mixed?: boolean; alias: string; suggestions: readonly string[]; onChange: (alias: string) => void };

/**
 * "Apelido do status", numa faixa mais escura: rótulo, "Digitar"/"Fechar", campo e pílulas dentro dela. Pílulas de sugestão + campo. No toque o campo começa fechado atrás de "Digitar" em toda tela
 * nova, salvo quando já há apelido (editar um status com apelido); com mouse fica sempre aberto.
 */
export default function AliasField({ mixed, alias, suggestions, onChange }: Props) {
  const hasMouse = useFinePointer();
  const [tapped, setTapped] = useState(() => alias !== "");
  const open = hasMouse || tapped;
  const inputRef = useRef<HTMLInputElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const inputId = useId();
  // Só o toque em "Digitar" foca o campo; aberto pelo apelido que já existe ou pelo mouse, não rouba o foco.
  const focusOnOpen = useRef(false);
  useEffect(() => {
    if (open && focusOnOpen.current) {
      focusOnOpen.current = false;
      inputRef.current?.focus();
    }
  }, [open]);

  const toggle = () => {
    if (tapped) {
      // Recolher não apaga o apelido; o foco volta ao botão (o campo some).
      setTapped(false);
      toggleRef.current?.focus();
      return;
    }
    focusOnOpen.current = true;
    setTapped(true);
  };
  // Recolhido com texto que não é pílula: mostra o apelido para o mestre não perdê-lo de vista.
  const hiddenAlias = !open && alias !== "" && !suggestions.includes(alias);

  return (
    <AliasBox>
      <FieldLabel>
        Apelido do status <OptionalNote>(opcional)</OptionalNote>
      </FieldLabel>
      {/* Irmão do rótulo (não filho): na grade da edição ele vai para a coluna do controle. */}
      {!hasMouse && (
        <TypeButton
          ref={toggleRef}
          type="button"
          data-alias-toggle
          aria-expanded={open}
          aria-controls={inputId}
          onClick={toggle}
        >
          {open ? "Fechar" : "Digitar"}
          <ExpandButton isExpanded={open} />
        </TypeButton>
      )}
      {mixed && <HelpLine>cada um mantém o seu</HelpLine>}
      {hiddenAlias && <HiddenAlias>{alias}</HiddenAlias>}
      {open && (
        <AliasInput
          id={inputId}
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
  row-gap: 8px; /* único espaçamento vertical entre rótulo, campo/texto recolhido e pílulas */
  padding: 8px 10px; /* igual em cima e embaixo */
  border-radius: 8px;
  background: ${colors.surfaceRecessed};

  > * { grid-column: 1 / -1; }
  > ${FieldLabel} { grid-column: 1; flex-wrap: wrap; margin-bottom: 0; } /* o espaço vem só do row-gap */
  > [data-alias-toggle] { grid-column: 2; grid-row: 1; }
`;

// Apelido recolhido: mesma fonte do campo, uma linha com reticências.
const HiddenAlias = styled.div`
  color: ${colors.textMuted};
  font-size: ${STATUS_TITLE_FONT_SIZE}px;
  line-height: 1.35; /* comporta descendentes (g, j, ç); sem altura fixa nem corte vertical */
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;

const AliasInput = styled(FormInput)`
  width: 100%;
  padding: 7px 10px;
  font-size: ${STATUS_TITLE_FONT_SIZE}px; /* vence a escala do FormInput (24 px no tablet) */
  line-height: 1.35;
`;

// Seta maior que a linha, alinhada ao texto, sem crescer a linha (padrão do JointProficiencyCard).
const TypeButton = styled.button`
  ${touchArea}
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
    width: 26px;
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
  ${touchArea}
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
