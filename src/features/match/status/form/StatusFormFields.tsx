import type { ReactNode } from "react";
import checkIcon from "../../../../assets/icons/Ativo 10.svg";
import { alpha, colors } from "../../../../styles/tokens";
import type { StatusEffect } from "../../combat/combatMessages";
import { attributeNames, skillNames } from "../../skills/skillSubjects";
import ColdFields from "./ColdFields";
import NumberStepper from "./NumberStepper";
import ExitFields from "./RecoveryTest";
import RestrainedFields from "./RestrainedFields";
import styled, { css } from "styled-components";
import { aliasSuggestions, type StatusFormValues, type StatusPickerItem } from "../statusForm";
import AffectsToggles from "./AffectsToggles";
import AliasField from "./AliasField";
import type { CharacterRow } from "./characterRow";
import ConductFields from "./ConductFields";
import ControllerPicker from "./ControllerPicker";
import InjuriesGrid from "./InjuriesGrid";
import IntensityStepper from "./IntensityStepper";
import SenseFields from "./SenseFields";
import WeakenedFields from "./WeakenedFields";
import WhoSeesField from "./WhoSeesField";
import { Field, FieldLabel, OptionalNote } from "./formControls";
import { SHEET_GAP } from "./sheetFrame";

type Props = {
  item: Pick<StatusPickerItem, "key" | "kind">;
  values: StatusFormValues;
  onChange: (patch: Partial<StatusFormValues>) => void;
  rows: readonly CharacterRow[];
  recipients?: readonly string[];
  effect?: StatusEffect;
  layout?: "stack" | "grid";
  openTest: (button: HTMLButtonElement) => void;
  mixedAlias?: boolean;
  mixedVisibility?: boolean;
  sums?: ReactNode;
};

export default function StatusFormFields(props: Props) {
  const { item, values, onChange, mixedAlias, mixedVisibility } = props;
  const grid = props.layout === "grid" && values.kind === "freezing";
  return (
    <FormContainer>
      <FormBody $grid={grid} $inWindow={props.layout === "grid"}>
        <AliasField mixed={mixedAlias} alias={values.alias} suggestions={aliasSuggestions(item)} onChange={(alias) => onChange({ alias })} />
        <KindFields {...props} />
        <WhoSeesField kind={item.kind} value={mixedVisibility ? undefined : values.whoSees} onChange={(whoSees) => onChange({ whoSees })} />
      </FormBody>
    </FormContainer>
  );
}

function KindFields({ item, values, onChange, rows, layout, effect, openTest, recipients = [], sums }: Props) {
  switch (item.kind) {
    case "paralyzed":
    case "stupefied":
    case "stunned":
      return (
        <>
          <IntensityStepper allowUndefined test={item.kind === "stupefied" ? attributeNames.Resilience : skillNames.Tenacity}
            value={values.points} onChange={(points) => onChange({ points })}>{sums}</IntensityStepper>
          {item.kind === "paralyzed" && <AffectsToggles domains={values.domains} onChange={(domains) => onChange({ domains })} />}
        </>
      );
    case "bleeding":
    case "burning":
    case "poisoned":
      return <IntensityStepper min={effect ? 0 : 1} value={values.intensity} onChange={(n) => onChange({ intensity: n ?? 1 })}>{sums}</IntensityStepper>;
    case "freezing":
      return <ColdFields values={values} onChange={onChange} effect={effect} grid={layout === "grid"} />;
    case "slowed":
      return (
        <Field>
          <FieldLabel>Desvantagem</FieldLabel>
          <NumberStepper ariaLabel="Desvantagem" min={1} max={10} value={values.disadvantage}
            onChange={(n) => onChange({ disadvantage: n ?? 1 })} />
        </Field>
      );
    case "sense":
    case "weakened":
      return (
        <>
          {item.kind === "sense" ? <SenseFields values={values} onChange={onChange} /> : <WeakenedFields values={values} onChange={onChange} />}
          <ExitFields values={values} onChange={onChange} openTest={openTest} />
        </>
      );
    case "restrained":
      return <RestrainedFields values={values} onChange={onChange} rows={rows} recipients={recipients} effect={effect} />;
    case "unconscious":
      return effect ? null : (
        <Field>
          <FieldLabel>Vem junto</FieldLabel>
          <Companion type="button" role="checkbox" aria-checked={values.bringProne} onClick={() => onChange({ bringProne: !values.bringProne })}>
            <Box $on={values.bringProne}>{values.bringProne && <img src={checkIcon} alt="" />}</Box>
            O Caído vem junto
          </Companion>
        </Field>
      );
    case "injured":
      return <InjuriesGrid values={values} onChange={onChange} />;
    case "compelled":
      return <ConductFields values={values} onChange={onChange} />;
    case "controlled":
      return <ControllerPicker rows={rows} value={values.controllerId} onChange={(controllerId) => onChange({ controllerId })} />;
    default:
      return null;
  }
}

const FormContainer = styled.div`
  container-type: inline-size;
  min-width: 0;
`;

const FormBody = styled.div<{ $grid: boolean; $inWindow: boolean }>`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: ${({ $inWindow }) => $inWindow ? 18 : SHEET_GAP}px;
  align-items: start;
  ${({ $grid }) => $grid && gridLayout}
`;

const Companion = styled.button`
  display: flex;
  align-items: center;
  gap: 14px;
  width: 100%;
  min-height: 44px;
  padding: 0 10px;
  border: 1px solid ${colors.borderInput};
  border-radius: 8px;
  background: none;
  color: ${colors.textPrimary};
  font-size: 14px;
  text-align: left;
  cursor: pointer;
`;
const Box = styled.span<{ $on: boolean }>`
  position: relative;
  flex: none;
  width: 26px;
  height: 26px;
  box-sizing: border-box;
  border-radius: 6px;
  border: 2px solid ${({ $on }) => $on ? colors.actionConfirm : colors.borderStrong};
  background: ${alpha(colors.surfaceDeep, 0.6)};
  img {
    position: absolute;
    left: 50%;
    top: 50%;
    width: 40px;
    max-width: none;
    transform: translate(-50%, -50%);
  }
`;

// Edição na janela: cada campo vira "rótulo | controle"; ajuda e demais filhos ficam na coluna do controle.
const gridLayout = css`
  ${Field} {
    display: grid;
    grid-template-columns: 130px minmax(0, 1fr);
    column-gap: 12px;
    align-items: center;
  }
  ${Field} > ${FieldLabel} { grid-column: 1; margin-bottom: 0; }
  ${Field} > :not(${FieldLabel}) { grid-column: 2; }
  ${Field} { width: 100%; box-sizing: border-box; }
  ${Field} > ${FieldLabel} { flex-wrap: wrap; }
  ${Field} > ${FieldLabel} ${OptionalNote} { flex-basis: 100%; font-size: 10.5px; }
  ${Field} > [data-alias-toggle] { position: static; grid-column: 2; justify-self: end; }
`;
