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

type Props = {
  item: Pick<StatusPickerItem, "key" | "kind">;
  values: StatusFormValues;
  onChange: (patch: Partial<StatusFormValues>) => void;
  /** A lista da partida (só o Controlado usa). */
  rows: readonly CharacterRow[];
  /** `grid` (janela de edição): uma grade só, rótulo à esquerda e controle (com a ajuda embaixo) à direita. */
  layout?: "stack" | "grid";
};

/**
 * Nome do contêiner de container query do formulário. Quem põe campos lado a lado pela largura do formulário
 * (e não da tela) usa este nome: a mesma regra vale na janela, na folha do tablet e em qualquer largura.
 */
export const STATUS_FORM_CONTAINER = "status-form";
/*
 * Faixas do formulário (largura do formulário, não da tela) nos tipos cujo único campo é a Intensidade:
 * - abaixo de 440 px (celular em pé, ~360): tudo empilhado — Apelido, Intensidade, Quem vê;
 * - de 440 a 599 px (janelas do computador, ~470: edição 500 − 32, aplicar 1060 − 540 − 32):
 *   Apelido | Intensidade na mesma linha, Quem vê em linha cheia;
 * - de 600 px para cima (folha do tablet em pé ~725, folha do celular deitado ~744): Apelido em linha cheia
 *   no topo e Intensidade (estreita) | Quem vê na linha de baixo.
 */
/** Largura mínima do formulário para a Intensidade ir ao lado do Apelido (faixa das janelas do computador). */
export const STATUS_FORM_PAIR_MIN = 440;
/**
 * Largura mínima do formulário para o Apelido ganhar a linha toda e a Intensidade ir ao lado do Quem vê (faixa das
 * folhas largas). Os 4 botões do Quem vê não podem quebrar linha: o mais largo, "Mestre e alvo" em negrito de
 * 11,5 px, mede ~77 px, e com o respiro (4 + 4) e a divisória pede ~86 px; 4 × 86 = 344 px de Quem vê, mais
 * Intensidade (160) e o vão (16) dá 520. Com 600 sobram 424 px (106 por botão).
 */
export const STATUS_FORM_WIDE_MIN = 600;
/** Largura da Intensidade ao lado do Quem vê, na faixa larga. */
const WIDE_INTENSITY_WIDTH = 160;
/**
 * Largura mínima do formulário para a Intensidade (150 px) ir ao lado do Afeta no Paralisado. Com 470 px, os
 * quatro botões do Afeta ganham (470 − 150 − 16 − 3 × 6) / 4 ≈ 72 px cada, o que "Movimento" pede; abaixo disso
 * ele aperta. A janela de aplicar dá 486 px de formulário (474 com a barra de rolagem), a folha do tablet em pé
 * ~725 e a do celular deitado ~744; o celular em pé (até ~400) fica empilhado.
 */
export const STATUS_FORM_AFFECTS_PAIR_MIN = 470;
/** Respiro vertical entre os campos; a folha aperta (`--status-form-gap`, 14 px). */
const FORM_GAP = "var(--status-form-gap, 18px)";

/** Os tipos cujo único campo é a Intensidade: ela divide a linha com o Apelido (ou com o Quem vê) quando cabe. */
const LONE_INTENSITY_KINDS: readonly string[] = ["stupefied", "stunned", "bleeding", "burning", "freezing", "poisoned", "slowed"];

/**
 * Apelido, os campos do kind, Quem vê. O Apelido é o nome deste status (sai ao lado do título: "Atordoado · Em
 * choque"), por isso vem logo abaixo do título, no mesmo lugar em todos os tipos. "Aplicar em" é da tela de aplicar.
 */
export default function StatusFormFields({ item, values, onChange, rows, layout = "stack" }: Props) {
  return (
    <FormContainer>
      <FormBody $grid={layout === "grid"} $pair={LONE_INTENSITY_KINDS.includes(item.kind)}>
        <AliasField alias={values.alias} suggestions={aliasSuggestions(item)} onChange={(alias) => onChange({ alias })} />
        <KindFields item={item} values={values} onChange={onChange} rows={rows} layout={layout} />
        <WhoSeesField kind={item.kind} value={values.whoSees} onChange={(whoSees) => onChange({ whoSees })} />
      </FormBody>
    </FormContainer>
  );
}

function KindFields({ item, values, onChange, rows, layout }: Props) {
  switch (item.kind) {
    case "paralyzed":
      return (
        <Row $pair={layout !== "grid"}>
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

/*
 * Paralisado: Intensidade e Afeta empilhados, o Afeta com os quatro botões na largura toda. Onde o formulário tem
 * largura (janela de aplicar, folha do tablet em pé, celular deitado), lado a lado: a Intensidade estreita e o Afeta
 * esticado no resto. A edição em janela (`grid`, rótulo | controle) continua empilhada.
 */
const Row = styled.div<{ $pair: boolean }>`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: ${FORM_GAP} 16px;
  align-items: start;

  ${({ $pair }) => $pair && css`
    @container ${STATUS_FORM_CONTAINER} (min-width: ${STATUS_FORM_AFFECTS_PAIR_MIN}px) {
      grid-template-columns: 150px minmax(0, 1fr);
    }
  `}
`;

// Contêiner da container query: mede a largura do formulário, não a da tela.
const FormContainer = styled.div`
  container: ${STATUS_FORM_CONTAINER} / inline-size;
  min-width: 0;
`;

const FormBody = styled.div<{ $grid: boolean; $pair: boolean }>`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: ${FORM_GAP};
  align-items: start;
  ${({ $grid }) => $grid && gridLayout}

  /*
   * Só nos tipos de Intensidade única, que têm três filhos: Apelido (1), Intensidade (2), Quem vê (3).
   * Janelas do computador: Apelido | Intensidade, Quem vê em linha cheia.
   */
  ${({ $pair, $grid }) => $pair && css`
    @container ${STATUS_FORM_CONTAINER} (min-width: ${STATUS_FORM_PAIR_MIN}px) {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: ${FORM_GAP} 16px;
      > :nth-child(n + 3) { grid-column: 1 / -1; }
      ${$grid && gridPairReset}
    }
  `}

  /*
   * Folhas largas (tablet em pé, celular deitado): Apelido em linha cheia; embaixo, Intensidade estreita | Quem vê.
   * A edição em janela (grade rótulo | controle) não chega a esta largura (janela de 500): fica na faixa de cima.
   */
  ${({ $pair, $grid }) => $pair && !$grid && css`
    @container ${STATUS_FORM_CONTAINER} (min-width: ${STATUS_FORM_WIDE_MIN}px) {
      grid-template-columns: ${WIDE_INTENSITY_WIDTH}px minmax(0, 1fr);
      > :nth-child(1) { grid-column: 1 / -1; }
      > :nth-child(n + 2) { grid-column: auto; }
    }
  `}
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

// Meia largura não comporta "rótulo | controle": Apelido e Intensidade (os dois primeiros) voltam a rótulo em cima;
// o Quem vê segue em grade. O rótulo fica na 1ª coluna e o "Digitar" do Apelido na 2ª, na mesma linha; o resto ocupa
// a largura toda.
const gridPairReset = css`
  > :nth-child(-n + 2) { grid-template-columns: minmax(0, 1fr) auto; align-items: start; column-gap: 8px; }
  > :nth-child(-n + 2) > ${FieldLabel} { grid-column: 1; }
  /* O rótulo do Apelido (1º) fica sem margem: a faixa dele espaça tudo pelo row-gap. O da Intensidade (2º) mantém o seu. */
  > :nth-child(2) > ${FieldLabel} { margin-bottom: 8px; }
  > :nth-child(-n + 2) > ${FieldLabel} ${OptionalNote} { flex-basis: auto; }
  > :nth-child(-n + 2) > :not(${FieldLabel}) { grid-column: 1 / -1; }
  > :nth-child(-n + 2) > [data-alias-toggle] { grid-column: 2; grid-row: 1; }
`;
