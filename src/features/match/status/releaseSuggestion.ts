import type { StatusEffect } from "../combat/combatMessages";

export function releaseReason(reasons: NonNullable<StatusEffect["releaseSuggested"]>): string {
  if (reasons.includes("dead")) return "está morto";
  const states: string[] = [];
  if (reasons.includes("stunned")) states.push("fora de ação");
  if (reasons.includes("prone")) states.push("caído");
  const parts = states.length ? [`está ${states.join(" e ")}`] : [];
  if (reasons.includes("movedAway")) parts.push("não está mais ao lado");
  return parts.join(" e ");
}
