import { memo, useId, useLayoutEffect, useRef } from "react";
import {
  Dia,
  Light,
  Rays,
  Node,
  Skill,
  Grp,
  Side,
  Mid,
  AroundBox,
  ListsBox,
  ListHead,
  ListItems,
  PickGrid,
} from "./SkillPicker.styles";
import GlowDiagram from "../../diagrams/GlowDiagram";
import { PHYSICAL_GEOMETRY } from "../../diagrams/geometry";
import { colors } from "../../../styles/tokens";
import { LANDSCAPE_PHONE_QUERY } from "../../../styles/breakpoints";
import useMediaQuery from "../../../hooks/useMediaQuery";
import { attributeNames, subjectLabel } from "./skillSubjects";
import type { AttributeName, SkillName, SkillSubject } from "./skillSubjects";

const PHYSICAL = {
  RES: ["Resistance", 0, -2, "Vitality", "Energy", "Defense"],
  Con: ["Constitution", 1, -1, "Tenacity", "Heal", "Breath"],
  SEN: ["Sense", 2, 0, "Vision", "Hearing", "Smell", "Tact", "Taste"],
  Dex: ["Dexterity", 1, 1, "Reflex", "Stealth", "Accuracy"],
  FLX: ["Flexibility", 0, 2, "Acrobatics", "Evasion", "Sneak"],
  Cel: ["Celerity", -1, 1, "Legerity", "Repel", "Feint"],
  AGI: ["Agility", -2, 0, "Accelerate", "Brake", "Quickness"],
  Str: ["Strength", -1, -1, "Grab", "Force", "Charge"],
} satisfies Record<string, [AttributeName, number, number, ...SkillName[]]>;

const MENTAL: AttributeName[] = ["Resilience", "Adaptability", "Judgment", "Creativity"];
const NEN: SkillName[] = ["Focus", "WillPower", "SelfKnowledge", "Coa"];
const CROP = { ...PHYSICAL_GEOMETRY, viewBox: "174 46 932 932" };
const STEP = 14.1;

type Props = {
  value?: SkillSubject;
  onPick: (subject: SkillSubject) => void;
  original?: SkillSubject;
  values?: Partial<Record<AttributeName | SkillName, number>>;
  place?: "sheet" | "roomy";
};

function Diamond({ value, onPick, original, values }: Props) {
  const rayId = useId();
  return (
    <Dia>
      <Light>
        <GlowDiagram geometry={CROP} color="physical" staticLight />
      </Light>
      <Rays viewBox="0 0 100 100" aria-hidden>
        <defs>
          <radialGradient id={rayId} gradientUnits="userSpaceOnUse" cx="50" cy="50" r="68">
            <stop offset=".44" stopColor={colors.diagramLight} />
            <stop offset=".62" stopColor={colors.diagramPhysicalWarm} stopOpacity=".9" />
            <stop offset="1" stopColor={colors.diagramPhysical} stopOpacity="0" />
          </radialGradient>
        </defs>
        {[
          [27.5, 29.3, 2, 3.8],
          [73.2, 29.3, 98, 4.5],
          [73.2, 71.2, 98, 96],
          [27.6, 71.3, 2, 97],
        ].map(([x1, y1, x2, y2], i) => (
          <g key={i} stroke={`url(#${rayId})`}>
            <line x1={x1} y1={y1} x2={x2} y2={y2} data-halo />
            <line x1={x1} y1={y1} x2={x2} y2={y2} />
          </g>
        ))}
      </Rays>
      {Object.entries(PHYSICAL).map(([id, [attribute, x, y, ...skills]]) => {
        const selected = value?.attribute === attribute;
        const near = value?.skill && skills.some((skill) => skill === value.skill);
        return (
          <Node
            key={id}
            type="button"
            aria-label={attributeNames[attribute]}
            aria-pressed={selected}
            title={attributeNames[attribute]}
            disabled={original?.attribute === attribute}
            $on={selected}
            data-near={near || undefined}
            style={{ left: `${50 + x * STEP}%`, top: `${50.3 + y * STEP}%` }}
            onClick={() => onPick({ attribute })}
          >
            <span>
              <b>{id}</b>
              {values?.[attribute] !== undefined && <i>{values[attribute]}</i>}
            </span>
          </Node>
        );
      })}
    </Dia>
  );
}

function SkillPicker(props: Props) {
  const { value, original, values, onPick, place = "sheet" } = props;
  const flat = useMediaQuery(LANDSCAPE_PHONE_QUERY);
  const wide = useMediaQuery("(min-width: 610px)");
  const side = wide || place === "roomy";
  const dense = useMediaQuery("(hover: hover) and (pointer: fine)") && place !== "sheet";
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    box.current?.querySelector("[aria-pressed=true]")?.scrollIntoView?.({ block: "nearest" });
  }, []);

  function choice(subject: SkillSubject, full = false) {
    const key = subject.attribute ?? subject.skill;
    const selected = key === (value?.attribute ?? value?.skill);
    return (
      <Skill
        key={key}
        type="button"
        aria-pressed={selected}
        disabled={key === (original?.attribute ?? original?.skill)}
        $on={selected}
        $wide={full}
        onClick={() => onPick(subject)}
      >
        <span>{subjectLabel(subject)}</span>
        {values?.[key] !== undefined && <i>{values[key]}</i>}
      </Skill>
    );
  }
  function group(id: keyof typeof PHYSICAL, align: "start" | "center" | "end") {
    const [, , , ...skills] = PHYSICAL[id];
    return (
      <Grp
        $align={align}
        className={align === "center" ? "cap" : undefined}
        data-g={id}
        data-end={align === "end" || undefined}
      >
        {skills.map((skill) => choice(skill === "Tact" ? { skill, face: "touch" } : { skill }))}
      </Grp>
    );
  }
  return (
    <PickGrid ref={box} $side={side} $flat={flat}>
      <AroundBox data-flat={flat || undefined} data-pc={dense || undefined}>
        <Side>
          {group("Str", "end")}
          {group("AGI", "end")}
          {group("Cel", "end")}
        </Side>
        <Mid>
          {group("RES", "center")}
          <Diamond {...props} />
          {group("FLX", "center")}
        </Mid>
        <Side>
          {group("Con", "start")}
          {group("SEN", "start")}
          {group("Dex", "start")}
        </Side>
      </AroundBox>
      <ListsBox $n={side ? 1 : 2} data-dense={dense || undefined}>
        <div>
          <ListHead $color={colors.diagramMental}>Mental</ListHead>
          <ListItems>{MENTAL.map((attribute) => choice({ attribute }, true))}</ListItems>
        </div>
        <div>
          <ListHead $color={colors.diagramNen}>Nen</ListHead>
          <ListItems>{NEN.map((skill) => choice({ skill }, true))}</ListItems>
        </div>
      </ListsBox>
    </PickGrid>
  );
}

export default memo(SkillPicker);
