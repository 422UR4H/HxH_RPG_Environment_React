import { colors } from "../../styles/tokens";

export type DiagramColor = "physical" | "mental" | "nen";

export const HUE: Record<DiagramColor, string> = {
  physical: colors.diagramPhysical,
  mental: colors.diagramMental,
  nen: colors.diagramNen,
};
