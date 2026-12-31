import { useEffect, useRef, useState } from "react";
import styled from "styled-components";
import { colors } from "../../../styles/tokens";
import { StageNoticeBox } from "../status/StageNotice";
import type { TextPart } from "../status/playerStatus";
import type { ClockChange, DyingWarning } from "./clockMessages";
import { coalesce, noticeText } from "./clockNotice";
import { useStoryClockView } from "./storyClockStore";
import type { StoryClockStore } from "./storyClockStore";

const SHOW_MS = 6000;

export function DyingNotice({ warning, parts, panelOpen }: {
  warning: DyingWarning;
  parts: readonly TextPart[];
  panelOpen: boolean;
}) {
  const [dismissed, setDismissed] = useState<DyingWarning | null>(null);
  if (panelOpen || dismissed === warning) return null;
  return <StageNoticeBox parts={parts} tone={colors.feedbackDanger} strong onClose={() => setDismissed(warning)} />;
}

// A projeção do jogador só informa a espera. O aviso do mestre tem um caminho próprio.
function playerNotice(change: ClockChange) {
  if (change.kind === "pause") {
    if (!change.reason) return "O tempo real pausou";
    if (change.reason === "awaitingMaster") return "O tempo parou, esperando o mestre.";
    if (change.reason === "dying") return null;
  }
  return noticeText(change);
}

type Props =
  | { change: ClockChange | null; changeSeq: number; text?: never; noticeKey?: never }
  /** Modo texto livre (ex.: alerta de tempo real do mestre): reaparece a cada `noticeKey` novo. */
  | { text: string | null; noticeKey: number; change?: never; changeSeq?: never };

/**
 * Aviso de palco para toda mudança de tempo feita pelo mestre — nada passa em silêncio.
 * Mudanças em sequência dentro da janela se fundem; cada uma reinicia os 6 s.
 */
export default function ClockNotice(props: Props) {
  const { change = null, changeSeq, text = null, noticeKey } = props;
  const key = changeSeq ?? noticeKey ?? 0;
  const [shown, setShown] = useState<ClockChange | null>(null);
  const [shownText, setShownText] = useState<string | null>(null);
  // O que já estava no estado ao montar é velho: só avisa o que chega depois.
  const seen = useRef(key);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Texto/mudança lidos por ref: só uma chave NOVA aceita um aviso e (re)inicia o relógio;
  // uma troca de identidade com a mesma chave não pode cancelar o timer em curso.
  const latest = useRef({ change, text });
  useEffect(() => {
    latest.current = { change, text };
  });

  useEffect(() => {
    if (key === seen.current) return;
    seen.current = key;
    const { change: c, text: t } = latest.current;
    if (noticeKey !== undefined) {
      if (!t) return;
      setShownText(t);
    } else {
      // Mudança silenciosa (limite, round…): não troca o aviso visível nem reinicia o relógio.
      if (!c || playerNotice(c) === null) return;
      setShown((prev) => (prev ? coalesce(prev, c) : c));
    }
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      timer.current = null;
      setShown(null);
      setShownText(null);
    }, SHOW_MS);
  }, [key, noticeKey]);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const out = noticeKey !== undefined ? shownText : shown ? playerNotice(shown) : null;
  if (!out) return null;
  return <Notice role="status" aria-live="polite">{out}</Notice>;
}

/**
 * O aviso de tempo real do mestre, a cada 5 min com o relógio correndo. Assina só a `alertKey`:
 * os tiques entre um múltiplo de 5 min e outro não o re-renderizam.
 */
export function RealTimeAlertNotice({ store }: { store: StoryClockStore }) {
  const alertKey = useStoryClockView(store, (v) => v.alertKey);
  return (
    <ClockNotice
      // Ao pausar a chave volta a 0: isso não é um aviso novo ("ligado há 0 min").
      text={alertKey > 0 ? `Tempo real ligado há ${alertKey * 5} min` : null}
      noticeKey={alertKey}
    />
  );
}

const Notice = styled.div`
  max-width: 100%;
  padding: 10px 14px;
  border-radius: 6px;
  border: 1px solid ${colors.feedbackWarningBorder};
  background: ${colors.surfaceSidebar};
  color: ${colors.textPrimary};
  font-size: 13px;
`;
