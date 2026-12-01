import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent, MouseEvent, PointerEvent } from "react";
import styled, { css } from "styled-components";
import { media } from "../../../styles/breakpoints";
import usePointerVerb from "../../../hooks/usePointerVerb";
import { colors, alpha } from "../../../styles/tokens";
import { swallowGhostPress } from "../../../utils/ghostPress";
import { createHoldTracker } from "../../tactical-map/hooks/useHoldGesture";
import { REACTION_BUTTONS, REACTION_BUTTON_LABELS } from "./reactionModel";
import type { ReactionButton, ReactionStatus } from "./reactionModel";

const STATUS_TEXT: Record<Exclude<ReactionStatus, "available">, string> = {
  sending: "Enviando a reação…",
  attached: "Reação enviada — aguardando o mestre",
  opened: "O mestre deu a palavra — narre sua reação",
};

/**
 * Os botões de reação de UM alvo meu. Toque rápido envia o botão como está; segurar (ou
 * botão direito) abre a configuração — o mesmo gesto de segurar da Fase 6, sem um segundo
 * mecanismo. Fora de "available" mostra só em que pé a reação está.
 */
export default function ReactionButtons({
  status,
  name,
  showName,
  compact,
  onQuick,
  onConfigure,
  armed,
  showArmedLine = true,
  armedNote,
  onCancelArmed,
}: {
  status: ReactionStatus;
  name: string;
  /** No painel, e no mapa quando o dono tem mais de um alvo. */
  showName?: boolean;
  /** No mapa: menor, para não cobrir as peças vizinhas. */
  compact?: boolean;
  onQuick: (b: ReactionButton) => void;
  onConfigure: (b: ReactionButton) => void;
  /** A fuga escolhida, esperando a casa no mapa: o botão fica aceso e a instrução aparece. */
  armed?: ReactionButton;
  /** `false`: quem usa mostra a instrução noutro lugar (`ArmedLine`). */
  showArmedLine?: boolean;
  /** Um aviso a mais sob a instrução da fuga armada (os movimentos empilhados que ela pode cancelar). */
  armedNote?: string;
  onCancelArmed?: () => void;
}) {
  // O timer do tracker dispara fora do render: lê sempre o callback mais novo.
  const onConfigureRef = useRef(onConfigure);
  useEffect(() => { onConfigureRef.current = onConfigure; }, [onConfigure]);
  // Este press já abriu a configuração? O toque longo do Android dispara `contextmenu`
  // logo depois do nosso timer — sem isto a configuração abriria duas vezes.
  const configuredRef = useRef(false);
  const [tracker] = useState(() =>
    createHoldTracker({
      onHold: (id) => {
        configuredRef.current = true;
        onConfigureRef.current(id as ReactionButton);
      },
    }),
  );
  // Desmontar no meio de um segurar não pode abrir a configuração depois.
  useEffect(() => () => tracker.cancel(), [tracker]);

  const label = showName ? `Reagir — ${name}` : "Reagir";

  if (status !== "available") {
    return (
      <Box $compact={!!compact} role="status">
        {showName && <GroupLabel>{name}</GroupLabel>}
        <StatusText>{STATUS_TEXT[status]}</StatusText>
      </Box>
    );
  }

  const handlePointerDown = (b: ReactionButton) => (e: PointerEvent<HTMLButtonElement>) => {
    configuredRef.current = false;
    // Botão direito fica só com o `contextmenu`: o pointerup dele chega antes do menu no
    // Windows (R20) e, se o tracker estivesse armado, viraria um envio.
    if (e.button !== 0) { tracker.cancel(); return; }
    tracker.start(b, e.clientX, e.clientY);
  };
  const handlePointerUp = (b: ReactionButton) => (e: PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    const outcome = tracker.end();
    // O Repelir abre uma caixa e a fuga some com os botões: o click deste toque cairia no que ficou no lugar.
    if (outcome !== "none" && e.pointerType !== "mouse") swallowGhostPress();
    // "hold" já chamou onConfigure no timer; só o "click" envia.
    if (outcome === "click") onQuick(b);
  };
  const handleContextMenu = (b: ReactionButton) => (e: MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    if (configuredRef.current) return;
    tracker.cancel();
    configuredRef.current = true;
    onConfigure(b);
  };
  const handleKeyDown = (b: ReactionButton) => (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    // Tecla segurada repete o keydown: um envio por toque.
    if (e.repeat) return;
    if (e.shiftKey) onConfigure(b);
    else onQuick(b);
  };
  // Leitor de tela e afins ativam o botão com um click sem ponteiro nem tecla antes (`detail`
  // 0). O click do mouse (detail ≥ 1) vem depois do pointerup, que já enviou; o do Enter/Espaço
  // não chega — o keydown acima o cancela.
  const handleClick = (b: ReactionButton) => (e: MouseEvent<HTMLButtonElement>) => {
    if (e.detail === 0) onQuick(b);
  };

  return (
    <Box $compact={!!compact} role="group" aria-label={`Reagir — ${name}`}>
      <GroupLabel>{label}</GroupLabel>
      <Row>
        {REACTION_BUTTONS.map((b) => (
          <Button
            key={b}
            type="button"
            $compact={!!compact}
            // Repelir sempre abre a caixa (a arma muda o resultado): o toque já configura.
            aria-label={`${REACTION_BUTTON_LABELS[b]} — ${b === "repel" ? "abre a configuração" : "segure para configurar"}`}
            onPointerDown={handlePointerDown(b)}
            onPointerMove={(e) => tracker.move(e.clientX, e.clientY)}
            onPointerUp={handlePointerUp(b)}
            // Mouse não captura o ponteiro: arrastar para fora manda os moves a outro elemento e o
            // tracker não os vê. No toque o leave só chega junto do up — não mexe nesse caminho.
            onPointerLeave={(e) => { if (e.pointerType === "mouse") tracker.cancel(); }}
            onPointerCancel={() => tracker.cancel()}
            onContextMenu={handleContextMenu(b)}
            onKeyDown={handleKeyDown(b)}
            onClick={handleClick(b)}
            aria-pressed={armed === b}
          >
            {REACTION_BUTTON_LABELS[b]}
          </Button>
        ))}
      </Row>
      {armed && showArmedLine && <ArmedLine button={armed} note={armedNote} onCancel={onCancelArmed} />}
    </Box>
  );
}

/** A instrução da fuga armada, com o "Cancelar". */
export function ArmedLine({
  button,
  note,
  onCancel,
}: {
  button: ReactionButton;
  note?: string;
  onCancel?: () => void;
}) {
  const verb = usePointerVerb().toLowerCase();
  return (
    <Armed role="status">
      <span>
        {REACTION_BUTTON_LABELS[button]}: {verb} no mapa a casa para onde fugir.
        {note && <> {note}</>}
      </span>
      {onCancel && (
        <CancelArmed type="button" onClick={onCancel}>
          Cancelar
        </CancelArmed>
      )}
    </Armed>
  );
}

const Box = styled.div<{ $compact: boolean }>`
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: ${({ $compact }) => ($compact ? "4px 6px" : "8px")};
  border-radius: 8px;
  background: ${colors.surfaceSidebar};
  color: ${colors.textPrimary};
  font-size: ${({ $compact }) => ($compact ? "11px" : "12px")};

  /* No mapa do celular: duas linhas (3 + 2) no lugar de uma faixa de ponta a ponta. */
  ${({ $compact }) =>
    $compact &&
    css`
      ${media.phone} {
        max-width: 248px;
      }
    `}
`;

const GroupLabel = styled.span`
  font-weight: 600;
  color: ${colors.textMuted};
`;

const StatusText = styled.span`
  color: ${colors.textMuted};
`;

const Row = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
`;

const Button = styled.button<{ $compact: boolean }>`
  padding: 4px 8px;
  border: 1px solid ${colors.brandAccent};
  border-radius: 6px;
  background: ${colors.surfaceInput};
  color: ${colors.textPrimary};
  font-size: ${({ $compact }) => ($compact ? "11px" : "12px")};
  cursor: pointer;
  /* Segurar no toque não pode selecionar o texto nem abrir o balão do sistema. */
  user-select: none;
  -webkit-touch-callout: none;
  touch-action: manipulation;

  /* Dedo: alvo maior, no painel e no mapa. */
  @media (pointer: coarse) {
    min-height: 36px;
  }

  /* Diferente do anel global de propósito: botões compactos lado a lado, o afastamento de 3 px
     invadiria o vizinho; e o verde do painel de combate identifica a reação. */
  &:focus-visible {
    outline: 2px solid ${colors.brandAccent};
    outline-offset: 1px;
  }

  /* A fuga armada: a mesma cor do destino que vai aparecer no mapa. */
  &[aria-pressed="true"] {
    border-color: ${colors.mapMoveIntent};
    background: ${alpha(colors.mapMoveIntent, 0.16)};
    font-weight: 700;
  }
`;

const Armed = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  color: ${colors.mapMoveIntent};
`;

const CancelArmed = styled.button`
  background: none;
  border: none;
  padding: 0;
  color: ${colors.textMuted};
  font-size: inherit;
  text-decoration: underline;
  cursor: pointer;
`;
