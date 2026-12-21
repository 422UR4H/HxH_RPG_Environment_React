import { useMemo } from "react";
import { useCharacterSheet } from "../../../hooks/useCharacterSheet";
import type { Participant } from "../../../types/match";
import type { FocusSubject } from "./panelFocus";
import type { CharacterVitals } from "./combatMessages";

export type Vitals = CharacterVitals;

/** A vida e a stamina de quem está no círculo do painel — só as que quem olha pode ver. */
export function useFocusVitals({
  token,
  subject,
  allowed,
  participants,
  liveVitals,
}: {
  token: string;
  subject: FocusSubject | undefined;
  /** Só quem tem acesso às barras deste personagem (o próprio jogador; o mestre, sempre). Parede: sempre. */
  allowed: boolean;
  participants: Participant[];
  liveVitals: Record<string, Vitals>;
}): Vitals {
  const characterId = subject?.kind === "character" && allowed ? subject.id : undefined;
  // `undefined` desliga a query: a ficha só é buscada para quem pode ver as barras.
  const { data: sheet } = useCharacterSheet(token, characterId);

  const { hp, sp } = readVitals(subject, allowed, participants, liveVitals, sheet);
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
  liveVitals: Record<string, Vitals>,
  sheet: { status?: { health?: Bar; stamina?: Bar } } | undefined,
): { hp?: Bar; sp?: Bar } {
  if (!subject) return {};
  if (subject.kind === "wall") {
    // Indestrutível (maxHp 0) não tem barra.
    return subject.maxHp > 0 ? { hp: { current: subject.hp, max: subject.maxHp } } : {};
  }
  if (!allowed) return {};

  const base = pieceVitals(subject.id, participants, liveVitals);
  return { hp: base.hp ?? sheet?.status?.health, sp: liveVitals[subject.id]?.sp ?? sheet?.status?.stamina ?? base.sp };
}

/** Mantém a lista de personagens em sincronia sem criar fichas privadas para terceiros. */
export function withLiveVitals(participants: Participant[], vitals: Record<string, Vitals>): Participant[] {
  return participants.map((p) => {
    const sheet = p.characterSheet;
    const live = vitals[sheet.uuid];
    const priv = sheet.private;
    if (!live || !priv) return p;
    return {
      ...p,
      characterSheet: {
        ...sheet,
        private: {
          ...priv,
          health: { ...priv.health, ...live.hp },
          stamina: { ...priv.stamina, ...live.sp },
        },
      },
    };
  });
}

/** A sessão prevalece sobre o último retrato REST, inclusive no turno ainda aberto. */
export function pieceVitals(
  characterId: string,
  participants: Participant[],
  liveVitals: Record<string, Vitals>,
): Vitals {
  const priv = participants.find((p) => p.characterSheet.uuid === characterId)?.characterSheet.private;
  const live = liveVitals[characterId];
  const hp = live?.hp ?? priv?.health;
  const sp = live?.sp ?? priv?.stamina;
  const aura = live?.aura;
  // A sala omite Aura sem Nen da Consciência. Sessões antigas enviavam 0/0.
  return { ...(hp && { hp }), ...(sp && { sp }), ...(aura && aura.max > 0 && { aura }) };
}
