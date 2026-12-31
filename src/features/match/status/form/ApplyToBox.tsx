import { touchArea } from "../../../../styles/touchArea";
import { useState } from "react";
import styled from "styled-components";
import Badge from "../../../../components/ions/Badge";
import ExpandButton from "../../../../components/ions/ExpandButton";
import checkIcon from "../../../../assets/icons/Ativo 10.svg";
import { iconButtonFx, iconFxTransition, selfIconFx } from "../../../../styles/iconButtonFx";
import { alpha, colors } from "../../../../styles/tokens";
import type { CharacterRow } from "./characterRow";
import CharacterRowCard from "./CharacterRowCard";
import { OptionalNote } from "./formControls";
import EyeIcon from "./EyeIcon";

export type ApplyToChange = { recipientIds: string[]; seers: string[] };

type Props = {
  rows: readonly CharacterRow[];
  recipientIds: readonly string[];
  /** Ids de PERSONAGEM de jogador marcados na coluna "Vê". */
  seers: readonly string[];
  /** Coluna "Vê" (só com "Quem vê = Escolher"). */
  showSeers: boolean;
  /** Quem já tem o status: linha apagada, "já aplicado" no lugar da caixa Recebe, não marcável (o olho continua). */
  alreadyHasIds: readonly string[];
  onChange: (next: ApplyToChange) => void;
  /** `recipients` (aplicar) ou `seersOnly` (edição, R5: sem a coluna Recebe). */
  mode?: "recipients" | "seersOnly";
  title?: string;
  defaultOpen?: boolean;
  single?: "holder" | "controller";
};

const plural = (n: number) => `${n} ${n === 1 ? "personagem" : "personagens"}`;

/**
 * "Aplicar em" (R6): uma caixa que contém a lista. O resumo (nomes + contagem + seta) é o topo; a lista
 * abre dentro, separada por um traço. Quem recebe já vem com o olho marcado (personagem de jogador).
 */
export default function ApplyToBox({
  rows, recipientIds, seers, showSeers, alreadyHasIds, onChange,
  mode = "recipients", title = "Aplicar em", defaultOpen = false, single,
}: Props) {
  const [open, setOpen] = useState(defaultOpen || (!!single && !recipientIds.length));
  const mark = single === "holder" ? "Segura" : single === "controller" ? "Controla" : "Recebe";
  const recipientsMode = mode === "recipients";
  const shown = recipientsMode ? recipientIds : seers;
  const names = rows.filter((r) => shown.includes(r.characterId)).map((r) => r.name);
  const columns = (recipientsMode ? 1 : 0) + (showSeers ? 1 : 0);

  const toggleRecipient = (row: CharacterRow) => {
    const has = recipientIds.includes(row.characterId);
    if (single) {
      const clear = has && single === "controller";
      onChange({ recipientIds: clear ? [] : [row.characterId], seers: [] });
      setOpen(clear);
      return;
    }
    const nextRecipients = has ? recipientIds.filter((id) => id !== row.characterId) : [...recipientIds, row.characterId];
    // Quem passa a receber já vem com o olho marcado; desmarcar quem recebe não tira o olho.
    const nextSeers = !has && !row.isNpc && !seers.includes(row.characterId) ? [...seers, row.characterId] : [...seers];
    onChange({ recipientIds: nextRecipients, seers: nextSeers });
  };
  const toggleSeer = (row: CharacterRow) => {
    const nextSeers = seers.includes(row.characterId) ? seers.filter((id) => id !== row.characterId) : [...seers, row.characterId];
    onChange({ recipientIds: [...recipientIds], seers: nextSeers });
  };

  return (
    <Box>
      <Summary type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <SummaryTitle>{title}{single === "controller" && <> <OptionalNote>(opcional)</OptionalNote></>}</SummaryTitle>
        <SummaryNames>
          <span>{single && names.length === 0 ? "escolha na lista" : names.join(", ")}</span>
          {single ? names.length > 0 && <small>{rows.find((r) => shown.includes(r.characterId))?.className}</small>
            : <small>{plural(names.length)}</small>}
        </SummaryNames>
        <Arrow><ExpandButton isExpanded={open} /></Arrow>
      </Summary>
      {open && (
        <List role={single ? "radiogroup" : undefined} aria-label={single ? title : undefined}>
          <Head $columns={columns}>
            <span>Personagem</span>
            {showSeers && <span>Vê</span>}
            {recipientsMode && <span>{mark}</span>}
          </Head>
          {rows.map((row) => {
            const hasIt = alreadyHasIds.includes(row.characterId);
            const receives = recipientIds.includes(row.characterId);
            return (
              <CharacterRowCard
                key={row.characterId}
                row={row}
                columns={columns}
                dimmed={hasIt}
                selected={!hasIt && recipientsMode && receives}
              >
                {showSeers && (
                  <Cell>
                    {row.isNpc ? (
                      <Badge tone="ongoing" size="sm" uppercase={false}>NPC</Badge>
                    ) : (
                      // "já aplicado" vale só para Recebe: o olho fica sempre à vista, senão uma marca escondida iria no fio.
                      <CheckBox
                        role="checkbox"
                        aria-checked={seers.includes(row.characterId)}
                        aria-label={`Vê ${row.name}`}
                        $on={seers.includes(row.characterId)}
                        onClick={() => toggleSeer(row)}
                      >
                        {seers.includes(row.characterId) && <EyeIcon size={19} />}
                      </CheckBox>
                    )}
                  </Cell>
                )}
                {recipientsMode && (
                  <Cell>
                    {hasIt ? (
                      <Has>já aplicado</Has>
                    ) : (
                      <CheckBox
                        role={single ? "radio" : "checkbox"}
                        aria-checked={receives}
                        aria-label={`${mark} ${row.name}`}
                        $on={receives}
                        onClick={() => toggleRecipient(row)}
                      >
                        {receives && <Check src={checkIcon} alt="" />}
                      </CheckBox>
                    )}
                  </Cell>
                )}
              </CharacterRowCard>
            );
          })}
        </List>
      )}
    </Box>
  );
}

const Box = styled.div`
  background: ${colors.surfaceInputHover};
  border: 1px solid ${colors.borderInput};
  border-radius: 10px;
`;

const Summary = styled.button`
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-height: 44px;
  box-sizing: border-box;
  padding: 5px 10px 5px 12px;
  border: 0;
  background: none;
  color: ${colors.textPrimary};
  text-align: left;
  cursor: pointer;
  ${iconButtonFx(1.05)}
`;

const SummaryTitle = styled.span`
  flex: none;
  font-size: 13px;
  font-weight: 700;
`;

const SummaryNames = styled.span`
  flex: 1;
  min-width: 0;
  font-size: 13px;
  line-height: 1.2;
  overflow: hidden;
  text-overflow: ellipsis;

  small { display: block; font-size: 11.5px; color: ${colors.textPlaceholderStrong}; }
`;

const Arrow = styled.span`
  flex: none;
  line-height: 0;

  img { width: 36px; height: 27px; }
`;

const List = styled.div`
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 8px 8px 10px;
  border-top: 1px solid ${colors.borderInput};
`;

const Head = styled.div<{ $columns: number }>`
  display: grid;
  grid-template-columns: 1fr repeat(${({ $columns }) => $columns}, 48px);
  padding: 0 7px;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: ${colors.textMuted};

  span:not(:first-child) { text-align: center; }
`;

const Cell = styled.div`
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
`;

// A caixa vazia tem 26 px; o check (40 px) fica centrado nela e vaza por igual para os quatro lados.
const CheckBox = styled.button.attrs({ type: "button" })<{ $on: boolean }>`
  ${touchArea}
  width: 26px;
  height: 26px;
  padding: 0;
  border-radius: 6px;
  border: 2px solid ${({ $on }) => ($on ? colors.actionConfirm : colors.borderStrong)};
  background: ${alpha(colors.surfaceDeep, 0.6)};
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: ${iconFxTransition};
  ${selfIconFx(1.15)}
`;

const Check = styled.img`
  position: absolute;
  left: 50%;
  top: 50%;
  width: 40px;
  max-width: none;
  transform: translate(-50%, -50%);
  pointer-events: none;
`;

/* "já aplicado" quebra em duas linhas na coluna de 48 px. */
const Has = styled.span`
  font-size: 10px;
  line-height: 1.1;
  text-align: center;
  color: ${colors.textMuted};
`;
