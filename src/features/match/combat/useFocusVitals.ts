import { useMemo } from "react";
import { useCharacterSheet } from "../../../hooks/useCharacterSheet";
import type { Participant } from "../../../types/match";
import type { FocusSubject } from "./panelFocus";

export type Vitals = {
  hp?: { current: number; max: number };
  sp?: { current: number; max: number };
};

/** A vida e a stamina de quem está no círculo do painel — só as que quem olha pode ver. */
export function useFocusVitals({
  token,
  subject,
  allowed,
  participants,
  liveHp,
}: {
  token: string;
  subject: FocusSubject | undefined;
  /** Só quem tem acesso às barras deste personagem (o próprio jogador; o mestre, sempre). Parede: sempre. */
  allowed: boolean;
  participants: Participant[];
  liveHp: Record<string, { hp: number; maxHp: number }>;
}): Vitals {
  const characterId = subject?.kind === "character" && allowed ? subject.id : undefined;
  // `undefined` desliga a query: a ficha só é buscada para quem pode ver as barras.
  const { data: sheet } = useCharacterSheet(token, characterId);

  const { hp, sp } = readVitals(subject, allowed, participants, liveHp, sheet);
  // O mesmo objeto enquanto os números não mudam: a cabeça do painel (memo) não re-renderiza à toa.
  const [hpCurrent, hpMax, spCurrent, spMax] = [hp?.current, hp?.max, sp?.current, sp?.max];
  return useMemo(
    () => ({
      ...(hpCurrent !== undefined && hpMax !== undefined && { hp: { current: hpCurrent, max: hpMax } }),
      ...(spCurrent !== undefined && spMax !== undefined && { sp: { current: spCurrent, max: spMax } }),
    }),
    [hpCurrent, hpMax, spCurrent, spMax],
  );
}

type Bar = { current: number; max: number };

function readVitals(
  subject: FocusSubject | undefined,
  allowed: boolean,
  participants: Participant[],
  liveHp: Record<string, { hp: number; maxHp: number }>,
  sheet: { status?: { health?: Bar; stamina?: Bar } } | undefined,
): { hp?: Bar; sp?: Bar } {
  if (!subject) return {};
  if (subject.kind === "wall") {
    // Indestrutível (maxHp 0) não tem barra.
    return subject.maxHp > 0 ? { hp: { current: subject.hp, max: subject.maxHp } } : {};
  }
  if (!allowed) return {};

  const priv = participants.find((p) => p.characterSheet.uuid === subject.id)?.characterSheet.private;
  const live = liveHp[subject.id];
  const hp = live
    ? { current: live.hp, max: live.maxHp }
    : (priv?.health ?? sheet?.status?.health);
  const sp = sheet?.status?.stamina ?? priv?.stamina;
  return { hp, sp };
}
