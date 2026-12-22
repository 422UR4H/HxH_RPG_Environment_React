import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { usePresence } from "../../hooks/usePresence";
import { useResizeObserver } from "../../hooks/useResizeObserver";
import { swallowGhostPress } from "../../utils/ghostPress";
import { headOverhang } from "./matchHeadGeometry";
import { PLAYER_RAIL_HEIGHT, RAIL_BAR_HEIGHT, sheetInitial } from "./cardSheet";
import { useCardSheet } from "./useCardSheet";
import { useShownAsideMode } from "./useShownAsideMode";
import { useAsideWidthMotion } from "./useAsideWidthMotion";
import type { AsideMode } from "./MatchStageTemplate.types";
import ExpandButton from "../ions/ExpandButton";
import {
  AsideExpandScrim,
  AsideScrim,
  AsideSurface,
  AsideWidthButton,
  AsideWidthIcon,
  AsideZone,
  CardContent,
  CardSpacer,
  CardSurface,
  MatchOverscrollGuard,
  Middle,
  PanelProbeBox,
  PanelScrim,
  PanelZone,
  QueueZone,
  RailZone,
  SheetBody,
  SheetCloseIcon,
  SheetCloseX,
  SheetScrim,
  SheetSurface,
  SheetZone,
  Shell,
  StageZone,
  TopBarZone,
} from "./MatchStageTemplate.styles";

export type { AsideMode };

type Props = {
  topbar: ReactNode;
  rail: ReactNode;
  stage: ReactNode;
  panel?: ReactNode;
  aside?: ReactNode;
  panelOpen?: boolean;
  asideMode?: AsideMode;
  /** O painel mostra algo largo (a ficha): a coluna alarga a partir de `asideUp` (só sem `queue`). */
  panelWide?: boolean;
  /** O conteúdo do painel não pede toque no mapa: no empilhado, um véu cobre o palco e o toque nele fecha o painel. */
  panelDismissible?: boolean;
  onDismissPanel?: () => void;
  /** O Histórico fechou por girar a tela: some no ato, sem deslizar (`useStageOverlays.asideCloseInstant`). */
  asideCloseInstant?: boolean;
  /** No celular em pé, com a gaveta aberta, um véu cobre o resto e o toque nele a fecha. */
  onDismissAside?: () => void;
  /** Só nas telas estreitas: o botão que alterna o Histórico entre 200 e 280. */
  onToggleAsideWidth?: () => void;
  /** A aba de soltura da borda do palco (só durante os arrastes do mestre): por cima do mapa, sem mexer nele. */
  asideDropTab?: ReactNode;
  /** O véu transparente do Histórico ampliado: o toque fora o dispensa. */
  onDismissExpandedAside?: () => void;
  /** No empilhado o painel é um cartão que se arrasta por cima do mapa, com a navegação recortada à frente dele. */
  panelCard?: boolean;
  /** Reserva a altura do envio no rodapé do jogador mesmo sem personagem. */
  playerRail?: boolean;
  /** Algo se escolhe no mapa: o cartão encolhe enquanto durar. */
  cardCompact?: boolean;
  /** O cartão foi arrastado até o rodapé. */
  onCollapseCard?: () => void;
  /** O cartão fechou com o foco dentro dele. */
  onCardFocusLost?: () => void;
  /**
   * O cartão está à vista: aberto, ou ainda descendo. O recorte e o botão redondo duram até a descida acabar.
   */
  onCardShownChange?: (shown: boolean) => void;
  /** Sem `panelCard`, no empilhado: o conteúdo do painel rola por dentro (`ActionPanelFrame`), não a zona. */
  panelInnerScroll?: boolean;
  /** Com `panelInnerScroll`: o conteúdo tem uma cabeça que vaza por cima do painel, sobre o mapa. */
  panelHead?: boolean;
  /**
   * Altura (px) do mapa coberta pelo cartão e/ou pela cabeça; 0 com o painel fechado, com colunas
   * laterais ou sem nada por cima. Arrastando o cartão, só avisa com a altura parada.
   */
  onPanelCover?: (px: number) => void;
  /** A fila fixa do mestre (só com colunas laterais): a coluna da esquerda divide em painel e fila. */
  queue?: ReactNode;
  /** No empilhado, painel e palco dividem a altura meio a meio. */
  panelHalf?: boolean;
  /**
   * A ficha: folha que se arrasta inteira no empilhado; aberta, toma o lugar da coluna da esquerda (painel e fila
   * somem) com colunas laterais abaixo de `asideUp` e no celular deitado; caixa sobre o mapa a
   * partir de `asideUp`.
   */
  sheet?: ReactNode;
  sheetOpen?: boolean;
  /** Tocaram fora da ficha, no X, ou a folha foi arrastada até o rodapé. */
  onDismissSheet?: () => void;
  /** A ficha fechou com o foco dentro dela. */
  onSheetFocusLost?: () => void;
  /**
   * Largura (px) da coluna da esquerda com colunas laterais: painel (deitado) e fila. A partir de
   * `asideUp` a coluna segue as medidas do computador.
   */
  columnWidth: number;
};

/**
 * As zonas da partida. O template decide ONDE cada zona aparece em cada tamanho; a página
 * decide O QUE vai dentro. Em pé até 1279 px é empilhado; deitado ou a partir de 1280 px há
 * colunas laterais (`media.side`):
 *
 * - Empilhado, celular em pé (< 600 px): mapa, painel e o rail deitado no rodapé. Sem
 *   `panelCard` (mestre; jogador sem personagem) o painel EMPURRA o mapa (com `panelHalf`, divide a
 *   altura ao meio; com `panelHead`, a cabeça dele vaza sobre o mapa); com `panelCard` (jogador com
 *   personagem) ele é um cartão por cima do mapa, que não muda de tamanho, e a navegação ganha o
 *   recorte do envio. A ficha é uma folha por trás do rodapé e o Histórico, uma gaveta com véu.
 * - Empilhado, tablet em pé (`media.tabletPortrait`): o mesmo, com o Histórico em coluna
 *   encaixada de 280 (200 só sob `asideNarrow`, a regra do mapa, com a alternância
 *   200/280/escondido) só na faixa do mapa (painel e rodapé passam por baixo, na largura toda).
 * - Colunas laterais (deitado, abaixo de 1280 px): rail em pé, coluna de `columnWidth`, Histórico
 *   de 280 (200 sob `asideNarrow`) e a ficha aberta no lugar da coluna; com `queue`, a fila ocupa a metade de baixo.
 * - Celular deitado (altura baixa, vale sobre os outros, por último): como as colunas, com
 *   Histórico de 280, ou 200 sob `asideNarrow` (alternância 200/280/escondido); a fila só divide a coluna
 *   com 500 px de altura. Abaixo disso, de 872 a 1151 px (`media.landscapeTwoColumnsCompact`), fila de 200 e
 *   painel de 280 lado a lado e o Histórico só abre por cima do mapa; a partir de 1152, as duas colunas regulares (240 + 320).
 * - Computador (`asideUp`): a ficha vira caixa de até 420 sobre o mapa; a aba Ficha do jogador
 *   alarga para 420.
 * - Widescreen (`wideUp`): a fila do mestre vira coluna própria à esquerda do painel.
 *
 * O rail e o rodapé são o MESMO componente: quem deita o rail é o CSS, não um ramo de
 * JavaScript. O `stage` nunca colapsa — é a única faixa flexível.
 */
export default function MatchStageTemplate({
  topbar,
  rail,
  stage,
  panel,
  aside,
  panelOpen = true,
  asideMode = "docked",
  panelWide = false,
  panelDismissible = false,
  onDismissPanel,
  onDismissAside,
  asideCloseInstant = false,
  onToggleAsideWidth,
  onDismissExpandedAside,
  asideDropTab,
  panelCard = false,
  playerRail = panelCard,
  cardCompact = false,
  onCollapseCard,
  onCardFocusLost,
  onCardShownChange,
  panelInnerScroll = false,
  panelHead = false,
  onPanelCover,
  queue,
  panelHalf = false,
  sheet,
  sheetOpen = false,
  onDismissSheet,
  onSheetFocusLost,
  columnWidth,
}: Props) {
  const sheetInColumn = !!sheet && sheetOpen;
  const asideOpen = asideMode !== "closed";
  // Saindo, a coluna continua desenhada no último modo em que esteve aberta (o `closed` perderia a ampliação).
  const asidePresence = usePresence(asideOpen, { instant: asideCloseInstant });
  // O painel sem cartão (mestre) desliza de baixo só no empilhado; o cartão tem o movimento dele (`useCardSheet`).
  const panelPresence = usePresence(panelOpen, { instant: panelCard });
  const shownAsideMode = useShownAsideMode(asideMode);
  const asideExpanded = shownAsideMode === "expanded" || shownAsideMode === "expandedOverDocked";
  // O modo que a coluna desenha pode atrasar o pedido: ao reduzir, segura a superfície de 280 até o fim do movimento.
  // Só a troca pedida pelo botão de largura ou pelo toque fora anima (virar a tela também muda o modo, no ato).
  const [widthIntent, setWidthIntent] = useState(false);
  useEffect(() => {
    if (widthIntent) setWidthIntent(false);
  }, [widthIntent]);
  const widthMotion = useAsideWidthMotion(shownAsideMode, widthIntent && asideOpen && asidePresence.phase === null);
  const drawnAsideMode = widthMotion.drawn;
  const drawnExpanded = drawnAsideMode === "expanded" || drawnAsideMode === "expandedOverDocked";
  const [cover, setCover] = useState(0);
  // Só acorda o template quando o painel muda de tamanho; quem mede é o efeito abaixo.
  const [, setObservedSize] = useState("");
  const probeRef = useRef<HTMLDivElement>(null);
  const middleRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLElement>(null);
  const zoneRef = useRef<HTMLElement>(null);
  const spacerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const asideZoneRef = useRef<HTMLElement>(null);
  const sheetZoneRef = useRef<HTMLElement>(null);
  const sheetSpacerRef = useRef<HTMLDivElement>(null);
  const sheetBodyRef = useRef<HTMLDivElement>(null);
  const reportedCover = useRef<number | undefined>(undefined);
  const cardOpen = panelCard && panelOpen && !!panel;
  const headOut = !panelCard && panelHead && panelOpen && !!panel;
  // O cartão muda de altura a cada quadro da rolagem: direto no CSS, sem passar pelo React.
  const coverByCard = useCallback(
    (px: number, settled: boolean, fullHeight: number) => {
      stageRef.current?.style.setProperty("--panel-cover", `${px}px`);
      if (!settled) return;
      // O Histórico já termina acima da linha do envio. O mapa pode ter atingido o teto antes do cartão parar.
      const overlap = Math.max(0, fullHeight - (PLAYER_RAIL_HEIGHT - RAIL_BAR_HEIGHT));
      asideZoneRef.current?.style.setProperty("--card-cover", `${overlap}px`);
      if (px === reportedCover.current) return;
      reportedCover.current = px;
      onPanelCover?.(px);
    },
    [onPanelCover],
  );
  const card = useCardSheet({
    open: cardOpen,
    compact: cardCompact,
    zoneRef,
    underRef: stageRef,
    spacerRef,
    contentRef,
    onCollapse: onCollapseCard,
    // Com o painel ainda aberto, o cartão só virou coluna: o foco continua à vista.
    onFocusLost: panelOpen ? undefined : onCardFocusLost,
    onCover: coverByCard,
  });
  const sheetMotion = useCardSheet({
    open: !!sheet && sheetOpen,
    initialHeight: sheetInitial,
    holdsCoast: true,
    zoneRef: sheetZoneRef,
    underRef: middleRef,
    spacerRef: sheetSpacerRef,
    contentRef: sheetBodyRef,
    onCollapse: onDismissSheet,
    onFocusLost: onSheetFocusLost,
  });
  // O cartão descendo ainda cobre o mapa: a medida da cabeça espera ele sumir.
  const cardShown = panelCard && !!panel && card.shown;
  const cardShownRef = useRef(onCardShownChange);
  useLayoutEffect(() => {
    cardShownRef.current = onCardShownChange;
  });
  // Antes da pintura: o rodapé da página já nasce no estado certo no quadro em que o cartão some.
  useLayoutEffect(() => {
    cardShownRef.current?.(cardShown);
  }, [cardShown]);
  // Mede na fase de layout de todo commit, e não só no ResizeObserver: ao girar a tela o mapa se
  // enquadra assim que o canvas muda de tamanho e já precisa saber quanto do pé está coberto.
  const measureHead = useCallback(() => {
    if (cardShown) return;
    const box = headOut ? probeRef.current?.getBoundingClientRect() : undefined;
    const px = box && box.height > 0 ? headOverhang(box.width) : 0;
    if (px === reportedCover.current) return;
    reportedCover.current = px;
    setCover(px);
    onPanelCover?.(px);
  }, [cardShown, headOut, onPanelCover]);
  useLayoutEffect(() => {
    measureHead();
  });
  // Histórico entrando em coluna: a célula é tomada no clique (o palco encolhe e o que flutua nele já vai para o
  // lugar final), mas o canvas segue com a largura antiga, estendido por baixo da célula, até o fim da entrada.
  // Antes da pintura; a gaveta (celular em pé) é absoluta e a ampliada tem célula de 0: nada a estender.
  const asideEntering = asidePresence.phase === "enter";
  useLayoutEffect(() => {
    const stage = stageRef.current;
    const zone = asideZoneRef.current;
    if (!stage) return;
    const inColumn = asideEntering && !!zone && getComputedStyle(zone).position === "relative";
    const width = inColumn ? zone.offsetWidth : 0;
    stage.style.setProperty("--aside-cover", `${width}px`);
    if (width > 0) stage.setAttribute("data-aside-cover", "");
    else stage.removeAttribute("data-aside-cover");
  }, [asideEntering]);
  // O toque na peça abre a ficha no pointerup: o mousedown e o click dele cairiam no véu, que a fecha.
  useLayoutEffect(() => {
    if (sheetOpen) swallowGhostPress();
  }, [sheetOpen]);
  return (
    <Shell>
      <MatchOverscrollGuard />
      <TopBarZone>{topbar}</TopBarZone>
      <Middle ref={middleRef} $queue={!!queue} $half={panelHalf} $playerRail={playerRail}>
        <StageZone ref={stageRef} $covered={cardShown || headOut} style={headOut ? panelCoverVar(cover) : undefined}>
          {stage}
          {asideDropTab}
          {panel && panelOpen && panelDismissible && (
            <PanelScrim data-testid="panel-scrim" aria-hidden onPointerDown={stopPointerDown} onClick={onDismissPanel} />
          )}
          {sheet && sheetOpen && onDismissSheet && (
            <SheetScrim data-testid="sheet-scrim" aria-hidden onPointerDown={stopPointerDown} onClick={onDismissSheet} />
          )}
        </StageZone>
        {panel && (
          <PanelZone
            ref={zoneRef}
            data-testid="match-panel"
            data-open={panelOpen || card.shown}
            data-closing={(!panelOpen && card.shown) || (!panelCard && panelPresence.closing) || undefined}
            inert={!panelCard && panelPresence.closing}
            onAnimationEnd={panelCard ? undefined : panelPresence.onAnimationEnd}
            data-wide={!!panelWide}
            // Superfície da mesa (o que uma folha por cima mede para ter no mínimo a altura dela). O cartão não
            // conta: a zona dele é a janela de arrasto, do tamanho do palco.
            data-table-surface={panelCard ? undefined : ""}
            $open={panelOpen || card.shown || (!panelCard && panelPresence.mounted)}
            $phase={panelCard ? null : panelPresence.phase}
            $card={panelCard}
            $head={headOut}
            $inner={!panelCard && (panelInnerScroll || panelHead)}
            $wide={panelWide}
            $queue={!!queue}
            $half={panelHalf}
            $columnWidth={columnWidth}
            $sheetInColumn={sheetInColumn}
          >
            {/* Os mesmos elementos em todo tamanho: girar a tela não pode remontar o painel. */}
            <CardSpacer ref={spacerRef} $card={panelCard} aria-hidden />
            <CardSurface $card={panelCard}>
              <CardContent ref={contentRef} $card={panelCard}>
                {panel}
              </CardContent>
            </CardSurface>
            {headOut && <PanelProbe probeRef={probeRef} onSize={setObservedSize} />}
          </PanelZone>
        )}
        {queue && (
          <QueueZone data-testid="match-queue" $columnWidth={columnWidth} $sheetInColumn={sheetInColumn}>
            {queue}
          </QueueZone>
        )}
        {sheet && (
          <SheetZone
            ref={sheetZoneRef}
            $playerRail={playerRail}
            data-testid="match-sheet-zone"
            data-open={sheetOpen || sheetMotion.shown}
            data-closing={(!sheetOpen && sheetMotion.shown) || undefined}
            $open={sheetOpen || sheetMotion.shown}
            $queue={!!queue}
          >
            <CardSpacer ref={sheetSpacerRef} $card aria-hidden />
            <SheetSurface>
              {onDismissSheet && (
                // O X vaza 10 px acima da ficha: conta como o topo dela para quem a cobre.
                <SheetCloseX type="button" aria-label="Fechar a ficha" onClick={onDismissSheet} data-table-surface="">
                  <SheetCloseIcon />
                </SheetCloseX>
              )}
              {/* O corpo, não a folha: com colunas laterais a folha é `display: contents` e não tem caixa. */}
              <SheetBody $playerRail={playerRail} ref={sheetBodyRef} data-table-surface="">{sheet}</SheetBody>
            </SheetSurface>
          </SheetZone>
        )}
        <RailZone $card={panelCard} $notched={cardShown}>{rail}</RailZone>
        {aside && (
          <AsideZone
            ref={asideZoneRef}
            $playerRail={playerRail}
            data-testid="match-aside"
            data-open={asideOpen}
            data-closing={asidePresence.closing || undefined}
            // Saindo não é alvo de soltura nem lista à mostra: o atributo some enquanto dura a saída.
            data-aside-zone={asidePresence.closing ? undefined : true}
            data-aside-mode={asideMode}
            data-sliding={asidePresence.phase !== null || undefined}
            inert={asidePresence.closing}
            onAnimationEnd={asidePresence.onAnimationEnd}
            $open={asidePresence.mounted}
            $phase={asidePresence.phase}
            $mode={drawnAsideMode}
            $queue={!!queue}
            $columnWidth={columnWidth}
          >
            <AsideSurface
              $expanded={drawnExpanded}
              $widthPhase={widthMotion.phase}
              onAnimationEnd={(e) => e.target === e.currentTarget && widthMotion.settle()}
              $headOut={headOut}
              $card={cardShown && !drawnExpanded}
              style={headOut ? panelCoverVar(cover) : undefined}
            >
              {aside}
            </AsideSurface>
            {asidePresence.mounted && onToggleAsideWidth && (
              <AsideWidthButton
                type="button"
                $mode={drawnAsideMode}
                $widthPhase={widthMotion.phase}
                aria-label={asideExpanded ? "Reduzir o Histórico" : "Ampliar o Histórico"}
                onClick={() => {
                  setWidthIntent(true);
                  onToggleAsideWidth();
                }}
              >
                <AsideWidthIcon $expanded={asideExpanded}>
                  <ExpandButton isExpanded={false} />
                </AsideWidthIcon>
              </AsideWidthButton>
            )}
          </AsideZone>
        )}
        {aside && asideOpen && asideExpanded && onDismissExpandedAside && (
          <AsideExpandScrim
            data-testid="aside-expand-scrim"
            aria-hidden
            onPointerDown={stopPointerDown}
            onClick={() => {
              setWidthIntent(true);
              onDismissExpandedAside();
            }}
          />
        )}
        {aside && asidePresence.mounted && onDismissAside && (
          <AsideScrim
            data-testid="aside-scrim"
            data-closing={asidePresence.closing || undefined}
            $phase={asidePresence.phase}
            aria-hidden
            onPointerDown={stopPointerDown}
            onClick={onDismissAside}
          />
        )}
      </Middle>
    </Shell>
  );
}

// O pan do mapa escuta `pointerdown` na `window` e o véu dispensa no `click`, não no
// pointerdown: dispensar no pointerdown desmontaria o véu no meio do gesto e o soltar cairia
// no canvas recém-descoberto. Por isso o pointerdown morre aqui.
const stopPointerDown = (e: PointerEvent<HTMLElement>) => e.stopPropagation();

const panelCoverVar = (px: number) => ({ "--panel-cover": `${px}px` }) as CSSProperties;

/** Mede o painel por um filho absoluto, que só existe com a cabeça à mostra: o observador começa junto com o alvo. */
function PanelProbe({
  probeRef,
  onSize,
}: {
  probeRef: RefObject<HTMLDivElement | null>;
  onSize: (size: string) => void;
}) {
  const { width, height } = useResizeObserver(probeRef);
  useEffect(() => onSize(`${width}x${height}`), [width, height, onSize]);
  return <PanelProbeBox ref={probeRef} aria-hidden />;
}
