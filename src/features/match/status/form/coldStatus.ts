import type { StatusEffect, StatusEffectParams } from "../../combat/combatMessages";
import { attributeNames, skillNames } from "../../skills/skillSubjects";
import { joinPt } from "../playerStatus";
import { LETHAL_COLD_RISES, statusLabel } from "../statusCatalog";
import type { StatusFormValues } from "../statusForm";

export const COLD = [
  ["Frio", "Água de 16 a 21 °C, ou ar perto de 0 °C com a roupa molhada", "10 minutos", "4 horas"],
  ["Muito frio", "Água de 10 a 16 °C, ou ar a −20 °C com vento, sem agasalho", "4 minutos", "1h40"],
  ["Gelado", "Água de 4 a 10 °C", "2 minutos", "50 minutos"],
  ["Congelante", "Água de 0 a 4 °C, ou nevasca sem proteção", "1 minuto", "25 minutos"],
  ["Extremo", "Mar polar, abaixo de 0 °C", "30 segundos", "12 minutos"],
];
export const WARM = [
  ["Abrigado", "Lugar seco e coberto, sem fonte de calor", "10 minutos"],
  ["Aquecido", "Fogueira, cobertor ou roupa seca perto do fogo", "4 minutos"],
  ["Tratado", "Banho morno, com cuidados de quem entende", "2 minutos"],
];

export const warmModes = ["sheltered", "warmed", "treated"] as const;
export const TESTS = [
  skillNames.Tenacity,
  skillNames.Energy,
  attributeNames.Resilience,
  skillNames.WillPower,
  skillNames.Vitality,
];

// Etiquetas da tabela de referência, independentes dos efeitos na partida.
function entry(kind: StatusEffect["kind"], other: Partial<StatusEffect> = {}): StatusEffect {
  return { id: kind, kind, params: {}, appliedAt: "", ...other };
}
export const caused = [
  [entry("slowed"), entry("sense", { sense: "tact", params: { level: "impaired" } })],
  [entry("weakened", { aptitude: "physical" })],
  [entry("weakened", { aptitude: "mental" })],
  [entry("weakened", { aptitude: "spiritual" })],
  [entry("unconscious")],
  [entry("dead")],
];
export const STEPS = ["Nada ainda", ...caused.slice(0, 5).map((list) => joinPt(list.map(statusLabel)))];

export function causedLabel(step: number) {
  if (step === 0) return STEPS[0];
  if (step === 5) return `tudo, até ${STEPS[5]}`;
  return joinPt(caused.slice(0, step).flat().map(statusLabel));
}

export function coldStartSummary({ coldBar, coldStep }: Pick<StatusFormValues, "coldBar" | "coldStep">) {
  if (coldBar === 0 && coldStep === 0) return "do zero";
  const parts = [];
  if (coldBar !== undefined) parts.push(`barra em ${coldBar}`);
  if (coldStep) parts.push(`já causou ${causedLabel(coldStep)}`);
  return parts.join(", ");
}

function duration(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  const parts = [];
  if (minutes) parts.push(`${minutes} ${minutes === 1 ? "minuto" : "minutos"}`);
  if (rest) parts.push(`${rest} ${rest === 1 ? "segundo" : "segundos"}`);
  return parts.join(" e ");
}

const intervals = [600, 240, 120, 60, 30];
const warmIntervals = { sheltered: 600, warmed: 240, treated: 120 };

// Apenas o efeito salvo avança. Nem o rascunho nem o tempo de parede entram na conta.
export function countdown({ cold, intensity }: StatusEffectParams) {
  if (!cold || cold.step === undefined || cold.elapsed === undefined) return;
  const { step, elapsed, unconsciousRises, descents, bar, mode } = cold;
  if (mode === "cold") {
    const seconds = cold.intervalSeconds ?? (intensity && intervals[intensity - 1]);
    if (step !== 5 || unconsciousRises === undefined || !seconds) return;
    return { label: "Morre de frio em", time: duration((LETHAL_COLD_RISES - unconsciousRises) * seconds - elapsed) };
  }
  if (descents === undefined || !bar || step === 0) return;
  return {
    label: `${STEPS[step]} sai em`,
    time: duration(Math.min(5 - descents, bar) * warmIntervals[mode] - elapsed),
  };
}
