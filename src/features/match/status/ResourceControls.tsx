import { useEffect, useId, useState } from "react";
import Collapse from "../../../components/atoms/Collapse";
import { colors } from "../../../styles/tokens";
import type { AdjustStatusBarPayload } from "../combat/combatMessages";
import type { Vitals } from "../combat/useFocusVitals";
import { ErrorBox } from "./form/ConfirmApplyStep";
import { Segmented, type SegmentedItem } from "./form/formControls";
import NumberStepper from "./form/NumberStepper";
import { Apply, Confirmation, Controls, Divider, Editor, Line, Reading, Summary, Track } from "./ResourceControls.styles";

type Adjustment = Omit<AdjustStatusBarPayload, "characterId">;
type Resource = Adjustment["resource"];
type Operation = Adjustment["operation"];
type Bar = NonNullable<Vitals[Resource]>;

type Props = {
  vitals: Vitals;
  initiallyExpanded: boolean;
  onAdjust?: (change: Adjustment) => void;
  pending?: boolean;
  error?: string;
  dead?: boolean;
  showDivider?: boolean;
};

const resources: Resource[] = ["hp", "sp", "aura"];
const labels = { hp: "Vida", sp: "Stamina", aura: "Aura" };
const paint = { hp: colors.vitalHp, sp: colors.vitalSp, aura: colors.vitalAura };
const operations: SegmentedItem<Operation>[] = [
  { value: "subtract", label: "Retirar" },
  { value: "add", label: "Somar" },
  { value: "set", label: "Definir" },
];

function limits({ current, max, min = 0 }: Bar, operation: Operation) {
  if (operation === "set") return { min, max };
  const capacity = operation === "subtract" ? current - min : max - current;
  return { min: 1, max: Math.max(1, capacity) };
}

function preview({ current, max, min = 0 }: Bar, operation: Operation, value: number) {
  const target = operation === "set" ? value : current + (operation === "add" ? value : -value);
  return target !== current && target >= min && target <= max ? target : undefined;
}

function signed(delta: number) {
  return delta > 0 ? `+${delta}` : `−${Math.abs(delta)}`;
}

const percent = (value: number, max: number) => max > 0 ? Math.max(0, Math.min(100, 100 * value / max)) : 0;

function ResourceBar({ resource, bar, active, editorId, onSelect, target, applied }: {
  resource: Resource;
  bar: Bar;
  active: boolean;
  editorId?: string;
  onSelect?: () => void;
  target?: number;
  applied: boolean;
}) {
  const { current, max, min = 0 } = bar;
  const fill = { width: `${percent(current, max)}%` };
  const aim = percent(target ?? current, max);
  return (
    <Line as={onSelect ? "button" : "div"} type={onSelect ? "button" : undefined}
      $active={active} aria-expanded={onSelect ? active : undefined} aria-controls={editorId} onClick={onSelect}>
      <b>{labels[resource]}</b>
      <Track $color={paint[resource]} $editing={active && !applied} role="progressbar" aria-label={labels[resource]}
        aria-valuenow={current} aria-valuemin={Math.min(current, min)} aria-valuemax={max}>
        <span className="loss" style={fill} />
        <span className="preview" style={{ clipPath: `inset(0 ${100 - aim}% 0 0)` }}>
          <span style={fill} />
        </span>
      </Track>
      <Reading>{current} <small>/ {max}</small></Reading>
    </Line>
  );
}

export function ResourceControls({
  vitals, initiallyExpanded, onAdjust, pending, error, dead, showDivider = true,
}: Props) {
  const editorId = useId();
  const [expanded, setExpanded] = useState(initiallyExpanded);
  const [selected, select] = useState<Resource>("hp");
  const [operation, setOperation] = useState<Operation>("subtract");
  const [quantity, setQuantity] = useState<number>();
  const [sent, setSent] = useState<{ resource: Resource; before: number; after: number }>();
  const resource = vitals[selected] ? selected : resources.find((key) => vitals[key]) ?? "hp";
  const bar = vitals[resource];

  // Só confirma o ajuste enviado daqui, depois que chegaram as barras ao vivo.
  const confirmed = sent && !pending && !error && resource === sent.resource && bar?.current === sent.after;
  useEffect(() => {
    if (!sent || pending) return;
    const timer = window.setTimeout(() => setSent(undefined), confirmed ? 1050 : 0);
    return () => window.clearTimeout(timer);
  }, [sent, pending, confirmed]);

  if (!bar) return null;
  const open = !!onAdjust && expanded;
  const { current } = bar;
  const { min, max } = limits(bar, operation);
  const value = Math.max(min, Math.min(max, quantity ?? (operation === "set" ? current : 10)));
  const locked = dead && resource === "hp";
  const target = locked ? undefined : preview(bar, operation, value);
  const reason = locked ? "Para mudar a Vida, tire o status Morto."
    : target === undefined ? "Escolha um valor que altere a barra dentro dos limites." : undefined;

  const choose = (nextResource: Resource, nextOperation: Operation) => {
    setExpanded(true);
    if (nextResource === resource && nextOperation === operation) return;
    select(nextResource);
    setOperation(nextOperation);
    // Um limite temporário da operação não substitui a escolha do mestre.
    setQuantity(nextResource === resource ? quantity ?? value : undefined);
    setSent(undefined);
  };

  const apply = () => {
    if (!open || !onAdjust || pending || confirmed || target === undefined) return;
    setSent({ resource, before: current, after: target });
    onAdjust({ resource, operation, value, expectedCurrent: current });
  };

  return (
    <Controls>
      {resources.map((key) => {
        const active = open && resource === key;
        const live = vitals[key];
        return live && <ResourceBar key={key} bar={live} resource={key} active={active}
          applied={!!confirmed && key === resource} target={active && !confirmed ? target : undefined}
          editorId={onAdjust ? editorId : undefined}
          onSelect={onAdjust && (() => active ? setExpanded(false) : choose(key, operation))} />;
      })}
      {onAdjust && (
        <Collapse id={editorId} open={open}>
          <Editor>
            <Segmented tone="neutral" items={operations} value={operation} ariaLabel="Operação"
              onChange={(next) => choose(resource, next)} />
            <NumberStepper key={`${resource}-${operation}-${min}-${max}`} tone="neutral" wheel ariaLabel={labels[resource]}
              min={min} max={max} value={value} onChange={(next) => { setSent(undefined); setQuantity(next); }} />
            <Confirmation>
              <Summary role="status" $color={paint[resource]}>
                {confirmed ? <>Aplicado · {signed(sent.after - sent.before)} de {labels[resource]}</>
                  : <>{labels[resource]}&emsp;{current}{target !== undefined && <> → <b>{target}</b> ({signed(target - current)})</>}</>}
              </Summary>
              <Apply disabled={pending || !!confirmed} blockedReason={reason} onClick={apply}>Aplicar</Apply>
            </Confirmation>
            {error && <ErrorBox role="alert">{error}</ErrorBox>}
          </Editor>
        </Collapse>
      )}
      {showDivider && <Divider />}
    </Controls>
  );
}
