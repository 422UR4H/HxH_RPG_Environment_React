import type { Domain } from "../statusForm";

export const DOMAIN_LABELS: Record<Domain, string> = {
  attack: "Ataque", defense: "Defesa", movement: "Movimento", dodge: "Esquiva",
};
export const DOMAIN_ORDER: Domain[] = ["attack", "defense", "movement", "dodge"];
