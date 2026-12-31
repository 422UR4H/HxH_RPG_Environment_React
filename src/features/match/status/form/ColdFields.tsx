import { useState } from "react";
import { createPortal } from "react-dom";
import styled, { css } from "styled-components";
import { alpha, colors } from "../../../../styles/tokens";
import { iconButtonFx } from "../../../../styles/iconButtonFx";
import useMediaQuery from "../../../../hooks/useMediaQuery";
import ExpandButton from "../../../../components/ions/ExpandButton";
import PillSelect from "../../../../components/molecules/PillSelect";
import arrow from "../../../../assets/icons/arrowheadDown.svg";
import type { StatusEffect } from "../../combat/combatMessages";
import type { StatusFormValues } from "../statusForm";
import { Field, FieldHelp, FieldLabel, HelpLine, Segmented } from "./formControls";
import { touchArea } from "../../../../styles/touchArea";
import NumberStepper from "./NumberStepper";
import ColdTable from "./ColdTable";
import { COLD, WARM, warmModes, STEPS, causedLabel, coldStartSummary, countdown } from "./coldStatus";

type Props = {
  values: StatusFormValues;
  onChange: (patch: Partial<StatusFormValues>) => void;
  effect?: StatusEffect;
  grid?: boolean;
};
const JOIN = [
  "",
  "",
  "Entra junto com Lento e Tato prejudicado.",
  "Entra junto com os dois anteriores.",
  "Entra junto com os três anteriores.",
  "Entra junto com todos os anteriores.",
];
const SIT =
  "No frio, a barra sobe com o relógio da história. A cada subida, o sistema rola um teste contra ela, e quem falha piora. Ao se aquecer, a barra desce e os efeitos saem aos poucos, sem teste.";

function Saved({ effect }: { effect: StatusEffect }) {
  const cold = effect.params.cold;
  const left = countdown(effect.params);
  return (
    <Field>
      <FieldLabel>
        Como está agora
        <FieldHelp
          label="Ajuda: Como está agora"
          text="A barra anda sozinha com o relógio. Para corrigir o número, tire o status e aplique de novo."
        />
      </FieldLabel>
      <Fixed>
        {cold?.bar !== undefined && (
          <span>
            Barra de frio: <b>{cold.bar}</b>
          </span>
        )}
        {cold?.step !== undefined && (
          <span>
            Já causou: <b>{causedLabel(cold.step)}</b>
          </span>
        )}
        {left && (
          <span>
            {left.label} <b>{left.time}</b>
          </span>
        )}
      </Fixed>
    </Field>
  );
}

export default function ColdFields({ values, onChange, effect, grid }: Props) {
  const [table, setTable] = useState(false);
  const { coldMode, intensity, coldInterval } = values;
  const warm = coldMode !== "cold";
  const w = warm ? WARM[warmModes.indexOf(coldMode)] : undefined;
  const i = intensity - 1;
  const v = w ? w[0] : intensity === 0 ? "Nen" : String(intensity);
  const label = warm ? "Aquecimento" : "Intensidade do frio";
  function setLevel(level: string) {
    if (warm) onChange({ coldMode: warmModes[WARM.findIndex((row) => row[0] === level)] });
    else onChange({ intensity: level === "Nen" ? 0 : Number(level) });
  }
  function changeSituation(next: string) {
    if (warm === (next === "warm")) return;
    if (next === "warm") {
      onChange({ coldMode: "sheltered", coldBar: values.coldBar || undefined });
    } else {
      onChange({ coldMode: "cold", coldBar: values.coldBar ?? 0 });
    }
  }
  return (
    <>
      {effect && <Saved effect={effect} />}
      <Field>
        <FieldLabel>
          Situação
          <FieldHelp label="Ajuda: Situação" text={SIT} />
        </FieldLabel>
        <Segmented
          ariaLabel="Situação"
          value={warm ? "warm" : "cold"}
          onChange={changeSituation}
          items={[
            { value: "cold", label: "No frio" },
            {
              value: "warm",
              label: "Se aquecendo",
              disabledReason: effect?.params.cold?.bar === 0 ? "Não há frio para retirar." : undefined,
            },
          ]}
        />
      </Field>
      <Field>
        <LevelLabel $grid={grid}>
          {label}
          <TableLink type="button" onClick={() => setTable(true)}>
            Ver tabela
          </TableLink>
        </LevelLabel>
        <Segmented
          ariaLabel={label}
          value={v}
          onChange={setLevel}
          items={(warm ? WARM.map((x) => x[0]) : ["1", "2", "3", "4", "5", "Nen"]).map((x) => ({
            value: x,
            label: x,
          }))}
        />
        {w && (
          <Says>
            <div>
              <b>{w[1]}</b>
              <span>A barra desce 1 a cada {w[2]}.</span>
            </div>
          </Says>
        )}
        {!warm && i >= 0 && (
          <Says>
            {COLD.map((c, k) => (
              <div key={c[0]} aria-hidden={k !== i} data-off={k !== i || undefined}>
                <b>
                  {c[0]}: {c[1][0].toLowerCase() + c[1].slice(1)}
                </b>
                <span>
                  A barra sobe 1 a cada {c[2]}. Um personagem médio apaga em cerca de {c[3]}.
                </span>
              </div>
            ))}
          </Says>
        )}
        {v === "Nen" && (
          <Nen>
            <span>A barra sobe 1 a cada</span>
            <NumberStepper
              ariaLabel="Segundos"
              value={coldInterval || undefined}
              onChange={(n) => onChange({ coldInterval: n ?? 0 })}
              min={1}
            />
            <span>segundos</span>
          </Nen>
        )}
      </Field>
      {!effect && <Start key={warm ? "warm" : "cold"} values={values} onChange={onChange} />}
      {table && createPortal(<ColdTable pick={v} onClose={() => setTable(false)} />, document.body)}
    </>
  );
}

function Start({ values, onChange }: Props) {
  const folds = useMediaQuery("(max-width: 609px) and (orientation: portrait)");
  const warm = values.coldMode !== "cold";
  const [open, setOpen] = useState(warm);
  const at = values.coldStep;
  const inner = (
    <Pair>
      <Field>
        <FieldLabel>
          Barra de frio
          <FieldHelp
            label="Ajuda: Barra de frio"
            text="É o número que ele precisa vencer a cada subida. Um personagem médio começa a falhar perto de 18 e apaga perto de 25."
          />
        </FieldLabel>
        <NumberStepper
          ariaLabel="Barra de frio"
          value={values.coldBar}
          onChange={(coldBar) => onChange({ coldBar })}
          min={warm ? 1 : 0}
          allowUndefined={warm}
        />
      </Field>
      <Field>
        <FieldLabel>O que o frio já causou</FieldLabel>
        <Skill
          value={STEPS[at]}
          onChange={(step) => onChange({ coldStep: STEPS.indexOf(step) })}
          options={STEPS.map((x) => ({ value: x, label: x }))}
          aria-label="O que o frio já causou"
        />
        {at > 1 && <HelpLine>{JOIN[at]}</HelpLine>}
      </Field>
    </Pair>
  );
  if (!folds) return inner;
  return (
    <FoldBox $open={open}>
      <FoldHead type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
        <FoldLabel>Ponto de partida</FoldLabel>
        <FoldText>{open ? "" : coldStartSummary(values)}</FoldText>
        <FoldArrow>
          <ExpandButton isExpanded={open} />
        </FoldArrow>
      </FoldHead>
      {open && <FoldBody>{inner}</FoldBody>}
    </FoldBox>
  );
}

const LevelLabel = styled(FieldLabel)<{ $grid?: boolean }>`
  ${({ $grid }) =>
    $grid &&
    css`
      flex-wrap: wrap;
      button {
        margin: 6px 0 0;
        order: 9;
      }
    `}
`;
const Two = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 14px 16px;
  align-items: start;
`;
const Fixed = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 9px 12px;
  border-radius: 8px;
  background: ${colors.surfaceRecessed};
  font-size: 13px;
  line-height: 1.35;
  color: ${colors.textMuted};
  b {
    font-weight: 600;
    color: ${colors.textPrimary};
  }
`;
const FoldBox = styled.div<{ $open: boolean }>`
  border: 1px solid ${colors.borderInput};
  border-radius: 8px;
  ${({ $open }) =>
    $open &&
    css`
      background: ${alpha(colors.shade, 0.16)};
    `}
`;
const FoldHead = styled.button`
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  ${touchArea}
  min-height: 40px;
  padding: 0 10px;
  border: 0;
  background: none;
  color: ${colors.textPrimary};
  text-align: left;
  cursor: pointer;
  ${iconButtonFx(1.08)}
`;
const FoldLabel = styled.span`
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: ${colors.textMuted};
`;
const FoldText = styled.span`
  flex: 1;
  font-size: 13.5px;
`;
const FoldArrow = styled.span`
  flex: none;
  line-height: 0;
  img {
    width: 36px;
    height: 27px;
  }
`;
const Skill = styled(PillSelect)`
  ${touchArea}
  width: 100%;
  box-sizing: border-box;
  height: 40px;
  padding: 0 50px 0 12px;
  border-radius: 8px;
  border: 1px solid ${colors.borderInput};
  background: ${colors.surfaceInput};
  color: ${colors.textPrimary};
  font-size: 15px;
  display: flex;
  align-items: center;
  &::after {
    content: "";
    position: absolute;
    right: 10px;
    top: 50%;
    width: 36px;
    height: 27px;
    translate: 0 -50%;
    background: url("${arrow}") center/contain no-repeat;
    pointer-events: none;
  }
  &[aria-expanded="true"]::after {
    rotate: 180deg;
  }
`;
const Pair = styled(Two)`
  @media (max-width: 609px) {
    grid-template-columns: minmax(0, 1fr);
  }
`;
const FoldBody = styled.div`
  padding: 0 10px 12px;
`;
const Says = styled.div`
  display: grid;
  > div {
    grid-area: 1/1;
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  [data-off] {
    visibility: hidden;
  }
  margin-top: 6px;
  padding: 8px 12px;
  border-radius: 8px;
  background: ${colors.surfaceRecessed};
  font-size: 13px;
  line-height: 1.35;
  b {
    font-weight: 600;
  }
  span {
    color: ${colors.textMuted};
  }
`;
const Nen = styled.div`
  display: grid;
  grid-template-columns: auto minmax(120px, 1fr) auto;
  align-items: center;
  gap: 10px;
  margin-top: 6px;
  padding: 8px 12px;
  border-radius: 8px;
  background: ${colors.surfaceRecessed};
  font-size: 13px;
  color: ${colors.textMuted};
`;
const TableLink = styled.button`
  position: relative;
  margin: -5px 0 -5px auto;
  height: 28px;
  padding: 0 10px;
  border: 1px solid ${colors.borderInput};
  border-radius: 8px;
  background: ${colors.surfaceInputHover};
  color: ${colors.textPrimary};
  font-size: 12.5px;
  font-weight: 600;
  letter-spacing: 0;
  text-transform: none;
  cursor: pointer;
  &::after {
    content: "";
    position: absolute;
    inset: -8px 0;
  }
`;
