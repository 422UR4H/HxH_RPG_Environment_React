// Os nomes do fio são os enums da ficha, inclusive nos testes automáticos.
export const skillNames = {
  Vitality: "Vitalidade", Energy: "Energia", Defense: "Defesa", Force: "Forçar", Grab: "Agarrar", Charge: "Carga",
  Quickness: "Rapidez", Accelerate: "Aceleração", Brake: "Freio", Legerity: "Ligeireza", Repel: "Repelir", Feint: "Finta",
  Acrobatics: "Acrobacia", Evasion: "Evasão", Sneak: "Deslizar", Reflex: "Reflexo", Accuracy: "Precisão", Stealth: "Furtividade",
  Vision: "Visão", Hearing: "Audição", Smell: "Olfato", Tact: "Tato", Taste: "Paladar", Heal: "Curar", Breath: "Respiração",
  Tenacity: "Tenacidade", Focus: "Foco", WillPower: "Força de Vontade", SelfKnowledge: "Autoconhecimento",
  Coa: "Controle de Aura", Mop: "MOP", Aop: "AOP",
};

export const attributeNames = {
  Resistance: "Resistência", Strength: "Força", Agility: "Agilidade", Celerity: "Celeridade",
  Flexibility: "Flexibilidade", Dexterity: "Destreza", Sense: "Sentido", Constitution: "Constituição",
  Resilience: "Resiliência", Adaptability: "Adaptabilidade", Judgment: "Julgamento", Creativity: "Criatividade",
  Flame: "Nen da Chama", Conscience: "Nen da Consciência",
};

export type SkillName = keyof typeof skillNames;
export type AttributeName = keyof typeof attributeNames;
export type SkillSubject =
  | { skill: SkillName; face?: "touch" | "balance" | "preemption"; attribute?: never }
  | { attribute: AttributeName; skill?: never; face?: never };

export function subjectLabel(subject: SkillSubject): string {
  return subject.skill ? skillNames[subject.skill] : attributeNames[subject.attribute];
}
