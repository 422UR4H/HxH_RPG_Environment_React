import { Fragment } from "react";
import styled from "styled-components";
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

type Props = {
  item: Pick<StatusPickerItem, "key" | "kind">;
  values: StatusFormValues;
  onChange: (patch: Partial<StatusFormValues>) => void;
  /** A lista da partida (só o Controlado usa). */
  rows: readonly CharacterRow[];
  /** Janela: no Paralisado, Intensidade e Afeta na mesma linha. */
  sideBySide: boolean;
  /** `grid` (janela de edição): uma grade só, rótulo à esquerda e controle (com a ajuda embaixo) à direita. */
  layout?: "stack" | "grid";
};

/** Os campos do kind, depois Apelido e Quem vê. "Aplicar em" é da tela de aplicar. */
export default function StatusFormFields({ item, values, onChange, rows, sideBySide, layout = "stack" }: Props) {
  const Wrap = layout === "grid" ? LabelGrid : Fragment;
  return (
    <Wrap>
      <KindFields item={item} values={values} onChange={onChange} rows={rows} sideBySide={sideBySide} />
      <AliasField alias={values.alias} suggestions={aliasSuggestions(item)} onChange={(alias) => onChange({ alias })} />
      <WhoSeesField kind={item.kind} value={values.whoSees} onChange={(whoSees) => onChange({ whoSees })} />
    </Wrap>
  );
}

function KindFields({ item, values, onChange, rows, sideBySide }: Props) {
  switch (item.kind) {
    case "paralyzed":
      return (
        <Row $sideBySide={sideBySide}>
          <IntensityStepper allowUndefined value={values.points} onChange={(points) => onChange({ points })} />
          <AffectsToggles domains={values.domains} onChange={(domains) => onChange({ domains })} />
        </Row>
      );
    case "stupefied":
    case "stunned":
      return <IntensityStepper allowUndefined value={values.points} onChange={(points) => onChange({ points })} />;
    case "bleeding":
    case "burning":
    case "freezing":
    case "poisoned":
      return <IntensityStepper value={values.hpPerRound} onChange={(n) => onChange({ hpPerRound: n ?? 1 })} />;
    case "slowed":
      return <IntensityStepper value={values.penalty} onChange={(n) => onChange({ penalty: n ?? 1 })} />;
    case "sense":
      return <SenseFields values={values} onChange={onChange} />;
    case "weakened":
      return <WeakenedFields values={values} onChange={onChange} />;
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

// Janela: a Intensidade fica estreita e o Afeta, encostado à esquerda dela, com 4 botões iguais.
const Row = styled.div<{ $sideBySide: boolean }>`
  display: ${({ $sideBySide }) => ($sideBySide ? "grid" : "flex")};
  grid-template-columns: 150px minmax(0, 340px);
  flex-direction: column;
  gap: 18px 16px;
  align-items: start;
`;

// Edição na janela: cada campo vira "rótulo | controle"; ajuda e demais filhos ficam na coluna do controle.
const LabelGrid = styled.div`
  display: flex;
  flex-direction: column;
  gap: 18px;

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
