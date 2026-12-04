import { memo, useEffect, useId, useMemo, useRef, useState, type CSSProperties, type JSX, type ReactElement } from "react";
import styled, { keyframes } from "styled-components";
import { colors } from "../../styles/tokens";
import { prefersReducedMotion } from "../../utils/prefersReducedMotion";
import type { DiagramGeometry, DiagramNode, DiagramShape } from "./geometry";
import {
  BEAD_BREATH_GROW,
  BEAD_BREATH_MAX_DELAY,
  BEAD_BREATH_SECONDS,
  BEAD_REFERENCE_RADIUS,
  BLEED_LINE_SCALE,
  CORE_CENTER_SCALE,
  CORE_LINE_WIDTH,
  CORE_SOFT_BLUR,
  CORE_SOFT_LINE_OPACITY,
  CORE_SOFT_LINE_WIDTH,
  GLOW_LAYERS,
  IGNITION_BEAD_DELAY_SECONDS,
  IGNITION_BEAD_POP_SECONDS,
  IGNITION_GLOW_DELAY_SECONDS,
  IGNITION_GLOW_SECONDS,
  IGNITION_LINE_SECONDS,
  IGNITION_STAGGER_SECONDS,
  PAINTED_BEAD_SCALE,
  PAINTED_LINE_SCALE,
  SHAPE_STROKE_SCALE,
  SWELL_DURATION_MS,
  SWELL_GROW,
  SWELL_INTERVAL_MS,
} from "./glowLayers";
import { resolvePaint, type PaintSpec } from "./paint";
import { featherStops } from "./featherProfile";
import { makeGlowImages, type Box, type Drawing, type GlowImages, type LayerPlan, type PartPlan, type Spot } from "./glowBitmaps";
import { shapeBounds, type Bounds } from "./shapeBounds";

export type DiagramColor = "physical" | "mental" | "nen";

export interface GlowDiagramProps {
  geometry: DiagramGeometry;
  color: DiagramColor;
  paint?: PaintSpec; // padrão "all"
  label?: string; // com rótulo vira role="img"; sem, é decorativo (aria-hidden)
}

const HUE: Record<DiagramColor, string> = {
  physical: colors.diagramPhysical,
  mental: colors.diagramMental,
  nen: colors.diagramNen,
};

const LIGHT = colors.diagramLight;
const HALO = colors.diagramLightHalo;

type Stop = [offset: number, color: string, opacity?: number];

// Corpo da bolinha: branco pequeno no centro, degradê longo até a cor, some na borda.
function beadStops(color: DiagramColor): Stop[] {
  if (color === "physical") {
    return [
      [0, LIGHT],
      [0.16, LIGHT],
      [0.34, colors.diagramPhysicalWarm],
      [0.55, colors.diagramPhysical],
      [0.78, colors.diagramPhysical, 0.55],
      [1, colors.diagramPhysical, 0],
    ];
  }
  const hue = HUE[color];
  return [
    [0, LIGHT],
    [0.16, LIGHT],
    [0.46, hue],
    [0.75, hue, 0.55],
    [1, hue, 0],
  ];
}

const WHITE_BEAD_STOPS: Stop[] = [
  [0, LIGHT],
  [0.3, LIGHT],
  [0.6, colors.diagramLightFadeNear],
  [0.8, colors.diagramLightFadeFar, 0.55],
  [1, colors.diagramLightFadeFar, 0],
];

const CENTER_STOPS: Stop[] = [
  [0, LIGHT],
  [0.45, LIGHT],
  [1, LIGHT, 0],
];

const BLEED_STOPS = (hue: string): Stop[] => [
  [0, hue, 1],
  [0.55, hue, 0.6],
  [1, hue, 0],
];

const renderStops = (stops: Stop[]) =>
  stops.map(([offset, color, opacity]) => (
    <stop key={offset} offset={offset} stopColor={color} stopOpacity={opacity ?? 1} />
  ));

// Pseudoaleatório determinístico (puro): cada instância tem a sua semente, então
// diagramas lado a lado não respiram em sincronia.
function hashSeed(text: string) {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) | 0;
  return Math.abs(h % 1000);
}
const noise = (seed: number, i: number) => {
  const x = Math.sin((seed + 1) * 97.13 + i * 12.9898) * 43758.5453;
  return x - Math.floor(x);
};

const vars = (v: Record<string, string | number>) => v as CSSProperties;

// Margem do recorte de cada peça além do que ela pinta, em desvios do desfoque: além de 3σ a cauda da
// gaussiana fica abaixo de meio nível de cor (0,13% × 255), então o recorte não muda nenhum pixel.
const REGION_SIGMAS = 3;
// Região de cada bolinha: o disco dela mais 0,25σ, com a borda esfumada por 1σ. Medido contra a
// versão de antes com a animação congelada nos mesmos instantes: é a combinação com menos diferença.
const BEAD_REGION_EXTRA_SIGMAS = 0.25;
const BEAD_REGION_FEATHER_SIGMAS = 1;

// Espera do desenho parado antes de fazer os bitmaps (ver o efeito que os faz).
const GLOW_BITMAP_DELAY_MS = 1500;

const parseViewBox = (viewBox: string): Box => {
  const [x, y, w, h] = viewBox.split(/[\s,]+/).map(Number);
  return { x, y, w, h };
};

function GlowDiagram({ geometry, color, paint = "all", label }: GlowDiagramProps): JSX.Element {
  const rawId = useId();
  const id = rawId.replace(/[^a-zA-Z0-9]/g, "");
  const seed = hashSeed(rawId);
  const rootRef = useRef<HTMLDivElement>(null);
  const [reduced] = useState(prefersReducedMotion);
  const [visible, setVisible] = useState(true);
  // À vista (o mesmo que `visible`, sem esperar o React): os bitmaps só são feitos assim.
  const shown = useRef(true);
  const resumers = useRef<(() => void)[]>([]);

  // Fora da tela: pausa as animações CSS e o inchaço.
  // Escondido por display: none num ancestral (a ficha fechada), a luz fica fora do desenho
  // (data-held). Ao reaparecer, o primeiro quadro já leva a ficha inteira para estilo e layout: a luz
  // (invisível nesse começo, a ignição a acende depois) entra no quadro seguinte, com os atrasos das
  // animações descontados do tempo entre os dois (--late), para acender e respirar no mesmo tempo.
  useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof IntersectionObserver === "undefined") return;
    let frame = 0;
    const observer = new IntersectionObserver(([entry]) => {
      shown.current = entry.isIntersecting;
      if (entry.isIntersecting) resumers.current.splice(0).forEach((resume) => resume());
      const { width, height } = entry.boundingClientRect;
      if (width === 0 && height === 0) {
        cancelAnimationFrame(frame);
        frame = 0;
        root.setAttribute("data-held", "");
      } else if (root.hasAttribute("data-held") && !frame) {
        const shown = Number(document.timeline?.currentTime ?? performance.now());
        frame = requestAnimationFrame((now) => {
          frame = 0;
          root.style.setProperty("--late", `${Math.max(0, now - shown) / 1000}s`);
          root.removeAttribute("data-held");
        });
      }
      setVisible(entry.isIntersecting);
    });
    observer.observe(root);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);

  // A cada pouco, uma bolinha (em todas as camadas) abre o halo um pouco mais.
  useEffect(() => {
    const root = rootRef.current;
    if (!root || reduced || !visible) return;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const interval = setInterval(() => {
      if (prefersReducedMotion()) return;
      const node = geometry.nodes[Math.floor(Math.random() * geometry.nodes.length)];
      if (!node) return;
      const beads = root.querySelectorAll(`.bead[data-node="${node.id}"]`);
      if (Array.from(beads).some((b) => b.classList.contains("swell"))) return;
      beads.forEach((b) => b.classList.add("swell"));
      const t = setTimeout(() => {
        beads.forEach((b) => b.classList.remove("swell"));
        timers.delete(t);
      }, SWELL_DURATION_MS);
      timers.add(t);
    }, SWELL_INTERVAL_MS);
    return () => {
      clearInterval(interval);
      timers.forEach(clearTimeout);
      root.querySelectorAll(".swell").forEach((b) => b.classList.remove("swell"));
    };
  }, [reduced, visible, geometry]);

  // A ficha re-renderiza a cada tecla: o desenho só muda com geometria, pintura, cor ou id.
  const vector = useMemo(() => drawDiagram(geometry, color, paint, id, seed), [geometry, color, paint, id, seed]);
  const [bitmaps, setBitmaps] = useState<{ for: Drawing; images: GlowImages } | null>(null);
  const images = bitmaps?.for === vector ? bitmaps.images : undefined;
  const content = useMemo(
    () => (images ? drawDiagram(geometry, color, paint, id, seed, images).element : vector.element),
    [vector, images, geometry, color, paint, id, seed],
  );

  // Tamanho na tela, em pixels do aparelho (os bitmaps são desenhados nele). Escondido (0), guarda o
  // último: o desenho que muda com a ficha fechada já ganha bitmaps no tamanho em que ela vai abrir.
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      const dpr = window.devicePixelRatio;
      if (width > 0 && height > 0)
        setSize((old) =>
          old?.width === width * dpr && old.height === height * dpr ? old : { width: width * dpr, height: height * dpr },
        );
    });
    observer.observe(root);
    return () => observer.disconnect();
  }, []);

  // Cada pedaço vira um bitmap, desenhado uma vez a partir do mesmo SVG (glowBitmaps). Sem isso, abrir
  // a ficha (display: none apaga o que estava desenhado) refazia um desfoque por pedaço. Até os
  // bitmaps ficarem prontos (e sem canvas, nos testes), vale o desenho vetorial.
  const source = useRef<{ for: Drawing; markup: string[]; defs: string } | null>(null);
  const urls = useRef<string[]>([]);
  useEffect(() => {
    const root = rootRef.current;
    if (!root || !size) return;
    if (source.current?.for !== vector) {
      // o desenho vetorial está no DOM (ainda não há bitmaps dele): guarda o SVG de cada camada
      const markup = Array.from(root.querySelectorAll("g[data-source]"), (g) => g.innerHTML);
      if (markup.length !== vector.plan.length) return;
      source.current = { for: vector, markup, defs: root.querySelector(".core defs")?.innerHTML ?? "" };
    }
    const { markup, defs } = source.current;
    const view = parseViewBox(geometry.viewBox);
    const unitPx = Math.min(size.width / view.w, size.height / view.h);
    let cancelled = false;
    // Só com o desenho parado um pouco: nem no meio do abrir da ficha, nem a cada clique da edição.
    const waiting = resumers.current;
    const whenShown = () => (shown.current ? Promise.resolve() : new Promise<void>((resume) => waiting.push(resume)));
    const timer = setTimeout(() => void makeGlowImages(vector.plan, markup, defs, unitPx, () => cancelled, whenShown).then((made) => {
      if (!made) return;
      if (cancelled) {
        made.flat().forEach((image) => URL.revokeObjectURL(image.url));
        return;
      }
      const old = urls.current;
      urls.current = made.flat().map((image) => image.url);
      setBitmaps({ for: vector, images: made });
      // os antigos saem depois que os novos estão na tela
      requestAnimationFrame(() => requestAnimationFrame(() => old.forEach((u) => URL.revokeObjectURL(u))));
    }), GLOW_BITMAP_DELAY_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      // quem esperava a ficha abrir segue, vê o cancelamento e para
      waiting.splice(0).forEach((resume) => resume());
    };
  }, [vector, size, geometry]);
  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), []);

  return (
    <Root
      ref={rootRef}
      data-motion={reduced ? "off" : "on"}
      data-paused={visible ? undefined : "true"}
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
    >
      {content}
    </Root>
  );
}

export default memo(GlowDiagram);

// Peça de uma camada de luz: o elemento e o bastante da geometria para saber se ela toca uma bolinha.
type Piece =
  | { kind: "shape"; el: ReactElement; shape: DiagramShape; bounds: Bounds; pad: number }
  | { kind: "line"; el: ReactElement; x1: number; y1: number; x2: number; y2: number; width: number }
  | { kind: "bead"; el: ReactElement; cx: number; cy: number; r: number };

interface Disc {
  node: DiagramNode;
  r: number;
}

function distanceToSegment(px: number, py: number, x1: number, y1: number, x2: number, y2: number) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / len2));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

// A peça alcança o disco? Folgado de propósito: peça a mais só custa desenho; a menos mudaria a luz.
function touches(piece: Piece, disc: Disc) {
  const { x, y } = disc.node;
  if (piece.kind === "shape") {
    const { bounds: b, pad, shape } = piece;
    const dx = Math.max(b.x0 - pad - x, 0, x - b.x1 - pad);
    const dy = Math.max(b.y0 - pad - y, 0, y - b.y1 - pad);
    if (Math.hypot(dx, dy) >= disc.r) return false;
    if (shape.kind !== "ellipse") return true;
    // disco inteiro dentro do vão do anel: não toca o traço
    const rx = shape.rx - pad - disc.r;
    const ry = shape.ry - pad - disc.r;
    return !(rx > 0 && ry > 0 && ((x - shape.cx) / rx) ** 2 + ((y - shape.cy) / ry) ** 2 < 1);
  }
  if (piece.kind === "bead") return Math.hypot(piece.cx - x, piece.cy - y) < piece.r + disc.r;
  return distanceToSegment(x, y, piece.x1, piece.y1, piece.x2, piece.y2) < disc.r + piece.width / 2;
}

// Desenho puro do diagrama (camadas de luz, defs e núcleo); memorizado no componente.
//
// Por que pedaços: a luz de antes era um grupo desfocado com as bolinhas respirando DENTRO dele, e
// qualquer mudança lá dentro obriga o navegador a desfocar a camada de novo a cada quadro. Agora cada
// camada é a mesma luz (o desfoque de todas as peças juntas, no mesmo espaço de cor de antes),
// cortada DEPOIS do desfoque em pedaços por máscaras que somam 1 em todo ponto: um pedaço por bolinha
// (o disco dela e o começo do halo, borda esfumada) e o resto. Os pedaços se somam (`plus-lighter`),
// então parados eles refazem a luz de antes. Cada pedaço é desfocado uma vez; a respiração da bolinha
// vira `transform` no pedaço dela e a da camada, `opacity` no grupo, as duas no compositor.
// Ver src/features/diagrams/CLAUDE.md (o que foi medido e por que cada escolha).
function drawDiagram(
  geometry: DiagramGeometry,
  color: DiagramColor,
  paint: PaintSpec,
  id: string,
  seed: number,
  images?: GlowImages,
): Drawing {
  const plan: LayerPlan[] = [];
  const resolved = resolvePaint(geometry, paint);
  const hue = HUE[color];
  const byId = new Map(geometry.nodes.map((n) => [n.id, n]));
  const widen = !resolved.all;
  const view = parseViewBox(geometry.viewBox);

  const ref = (name: string) => `url(#${id}-${name})`;
  const beadFill = (painted: boolean) => (painted ? ref("bead") : ref("bead-light"));
  // Centro da bolinha na caixa do <svg> (viewBox com "meet": escala = a menor das duas, centrado),
  // em unidades da raiz, que é contêiner de tamanho: origem da escala da respiração.
  const unit = `min(100cqw, ${(view.w / view.h) * 100}cqh) / ${view.w}`;
  const origin = (n: DiagramNode) =>
    `calc(50cqw + ${unit} * ${n.x - view.x - view.w / 2}) calc(50cqh + ${unit} * ${n.y - view.y - view.h / 2})`;

  const shapeHalo = (s: DiagramShape, width: number, stroke: string, key: string) =>
    s.kind === "ellipse" ? (
      <ellipse key={key} cx={s.cx} cy={s.cy} rx={s.rx} ry={s.ry} fill="none" stroke={stroke} strokeWidth={width} />
    ) : (
      <path
        key={key}
        d={s.d}
        fill={stroke}
        stroke={stroke}
        strokeWidth={width * SHAPE_STROKE_SCALE}
        strokeLinejoin="round"
      />
    );

  const layers = GLOW_LAYERS.map((layer, li) => {
    // A figura da camada, na ordem de pintura de sempre.
    const pieces: [boolean, Piece][] = [];
    const discs: Disc[] = [];
    geometry.shapes.forEach((s, si) => {
      const p = resolved.all;
      pieces.push([
        p,
        {
          kind: "shape",
          el: shapeHalo(s, layer.line, p ? hue : HALO, `s${si}`),
          shape: s,
          bounds: shapeBounds(s),
          pad: (s.kind === "ellipse" ? layer.line : layer.line * SHAPE_STROKE_SCALE) / 2,
        },
      ]);
    });
    geometry.segments.forEach(([a, b]) => {
      const A = byId.get(a)!;
      const B = byId.get(b)!;
      const p = resolved.isSegmentPainted(a, b);
      const width = layer.line * (p && widen ? PAINTED_LINE_SCALE : 1);
      pieces.push([
        p,
        {
          kind: "line",
          x1: A.x,
          y1: A.y,
          x2: B.x,
          y2: B.y,
          width,
          el: (
            <line
              key={`l${a}-${b}`}
              data-segment={`${a}-${b}`}
              x1={A.x}
              y1={A.y}
              x2={B.x}
              y2={B.y}
              stroke={p ? hue : HALO}
              strokeWidth={width}
              strokeLinecap="round"
            />
          ),
        },
      ]);
    });
    geometry.nodes.forEach((n) => {
      const p = resolved.isNodePainted(n.id);
      const r = n.r * layer.ring * (p && widen ? PAINTED_BEAD_SCALE : 1);
      discs.push({ node: n, r });
      pieces.push([
        p,
        {
          kind: "bead",
          cx: n.x,
          cy: n.y,
          r,
          el: <circle key={`c${n.id}`} data-node={n.id} cx={n.x} cy={n.y} r={r} fill={p ? hue : HALO} />,
        },
      ]);
    });
    const bleedWidth = layer.line * BLEED_LINE_SCALE;
    const ordered: Piece[] = [
      // branco primeiro, colorido por cima, e o vazamento por último
      ...pieces.filter(([p]) => !p).map(([, piece]) => piece),
      ...pieces.filter(([p]) => p).map(([, piece]) => piece),
      ...resolved.bleeds.map(
        (bl, bi): Piece => ({
          kind: "line",
          x1: bl.from.x,
          y1: bl.from.y,
          x2: bl.to.x,
          y2: bl.to.y,
          width: bleedWidth,
          el: (
            <line
              key={`b${bi}`}
              x1={bl.from.x}
              y1={bl.from.y}
              x2={bl.to.x}
              y2={bl.to.y}
              stroke={ref(`bleed${bi}`)}
              strokeWidth={bleedWidth}
              strokeLinecap="round"
            />
          ),
        }),
      ),
    ];

    const margin = REGION_SIGMAS * layer.blur;
    const feather = BEAD_REGION_FEATHER_SIGMAS * layer.blur;
    const featherReach = REGION_SIGMAS * feather;
    const square = (n: DiagramNode, half: number): Box => ({ x: n.x - half, y: n.y - half, w: 2 * half, h: 2 * half });
    const regionOf = (b: Box) => ({ x: b.x, y: b.y, width: b.w, height: b.h });
    // Região de saída de cada bolinha: o disco dela e o começo do halo, com borda esfumada.
    const outR = (d: Disc) => d.r + BEAD_REGION_EXTRA_SIGMAS * layer.blur;
    // A borda esfumada: o disco desfocado por 1σ, desenhado como gradiente radial com o perfil exato
    // (featherProfile). Um gradiente por raio e por cor (mostra/esconde), reaproveitado pelas bolinhas.
    const radii = [...new Set(discs.map(outR))];
    const gradientId = (d: Disc, show: boolean) => `${id}-g${li}${show ? "s" : "h"}${radii.indexOf(outR(d))}`;
    const gradients = radii.flatMap((radius, ri) => {
      const { stops } = featherStops(radius, feather);
      return [true, false].map((show) => (
        <radialGradient key={`g${show ? "s" : "h"}${ri}`} id={`${id}-g${li}${show ? "s" : "h"}${ri}`}>
          {stops.map((stop, si) => (
            <stop
              key={si}
              offset={stop.offset}
              stopColor={show ? colors.diagramMaskShow : colors.diagramMaskHide}
              stopOpacity={stop.opacity}
            />
          ))}
        </radialGradient>
      ));
    });
    const spot = (d: Disc, show: boolean, key: string) => (
      <circle key={key} cx={d.node.x} cy={d.node.y} r={outR(d) + featherReach} fill={`url(#${gradientId(d, show)})`} />
    );
    const blurId = `${id}-f${li}`;
    // Recorte retangular em CSS (caixa de referência = viewBox): limita a camada que o navegador cria
    // para o pedaço, senão ela teria o tamanho da região do desfoque.
    const clipTo = (b: Box) => {
      const [x0, y0, x1, y1] = [b.x - view.x, b.y - view.y, b.x + b.w - view.x, b.y + b.h - view.y];
      return `polygon(${x0}px ${y0}px, ${x1}px ${y0}px, ${x1}px ${y1}px, ${x0}px ${y1}px) view-box`;
    };
    // Um pedaço: a luz inteira da camada (o desfoque de todas as peças que alcançam a região, igual
    // ao de antes), recortada DEPOIS do desfoque pela máscara da região. As máscaras somam 1 em todo
    // ponto, então a soma dos pedaços é a luz de antes.
    const layerPlan: LayerPlan = { box: { x: 0, y: 0, w: 0, h: 0 }, blur: layer.blur, parts: [] };
    plan.push(layerPlan);
    const spotOf = (d: Disc): Spot => ({ cx: d.node.x, cy: d.node.y, radius: outR(d), sigma: feather });
    // O pedaço é sempre o mesmo <div> (a respiração e o inchaço ficam nele e não recomeçam na troca).
    // Vetorial: o <svg> do diagrama inteiro dentro dele. Com o bitmap pronto (glowBitmaps): só a imagem
    // (a luz já desfocada e recortada) no fundo do <div>, do tamanho da caixa do pedaço no viewBox.
    const part = (
      key: string,
      maskBox: Box,
      mask: ReactElement[],
      body: () => ReactElement,
      spots: Omit<PartPlan, "box">,
      extra: { className?: string; style?: CSSProperties; [attribute: string]: unknown } = {},
    ) => {
      const image = images?.[li]?.[layerPlan.parts.length];
      layerPlan.parts.push({ box: maskBox, ...spots });
      if (image) {
        const { box } = image;
        const center = spots.show && { x: spots.show.cx, y: spots.show.cy };
        return (
          <div
            key={key}
            className="part"
            data-image=""
            {...extra}
            style={{
              ...extra.style,
              backgroundImage: `url(${image.url})`,
              // translate (e não left/top): o layout arredonda a posição ao pixel e desloca a luz
              translate: `calc(50cqw + ${unit} * ${box.x - view.x - view.w / 2}) calc(50cqh + ${unit} * ${box.y - view.y - view.h / 2})`,
              width: `calc(${unit} * ${box.w})`,
              height: `calc(${unit} * ${box.h})`,
              // a origem da respiração no centro da bolinha, agora relativa à caixa da imagem
              ...(center && {
                transformOrigin: `${((center.x - box.x) / box.w) * 100}% ${((center.y - box.y) / box.h) * 100}%`,
              }),
            }}
          />
        );
      }
      return (
        <div key={key} className="part" {...extra}>
          <svg viewBox={geometry.viewBox} overflow="visible">
            <mask id={`${id}-m${li}${key}`} maskUnits="userSpaceOnUse" {...regionOf(maskBox)}>
              {mask}
            </mask>
            <g mask={ref(`m${li}${key}`)} style={{ clipPath: clipTo(maskBox) }}>
              {body()}
            </g>
          </svg>
        </div>
      );
    };
    const blurred = (content: Piece[], extra: object = {}) => (
      <g filter={`url(#${blurId})`} {...extra}>
        {content.map((piece) => piece.el)}
      </g>
    );

    let x0 = view.x;
    let y0 = view.y;
    let x1 = view.x + view.w;
    let y1 = view.y + view.h;
    discs.forEach(({ node, r }) => {
      x0 = Math.min(x0, node.x - r);
      y0 = Math.min(y0, node.y - r);
      x1 = Math.max(x1, node.x + r);
      y1 = Math.max(y1, node.y + r);
    });
    const restBox = { x: x0 - margin, y: y0 - margin, w: x1 - x0 + 2 * margin, h: y1 - y0 + 2 * margin };
    layerPlan.box = restBox;
    const rest = part(
      "r",
      restBox,
      [
        // um desfoque por camada, para todos os pedaços (cada um recorta o seu pedaço depois)
        <filter key="blur" id={blurId} filterUnits="userSpaceOnUse" {...regionOf(restBox)}>
          <feGaussianBlur stdDeviation={layer.blur} />
        </filter>,
        // a borda esfumada é a mesma nas duas máscaras (mostra/esconde), então elas sempre somam 1
        ...gradients,
        <rect key="all" {...regionOf(restBox)} fill={colors.diagramMaskShow} />,
        ...discs.map((d) => spot(d, false, `h${d.node.id}`)),
      ],
      () => blurred(ordered, { "data-source": li }),
      { hide: discs.map(spotOf) },
    );

    const beads = discs.map((disc, ni) => {
      const { node: n } = disc;
      const reach = outR(disc) + featherReach;
      const s = n.r / BEAD_REFERENCE_RADIUS;
      const k = li * 100 + ni * 3;
      const [minDur, maxDur] = BEAD_BREATH_SECONDS;
      const earlier = discs.slice(0, ni).filter((d) => Math.hypot(d.node.x - n.x, d.node.y - n.y) < outR(d) + featherReach + reach);
      const sources: Disc = { node: n, r: reach + margin };
      return part(
        `n${ni}`,
        square(n, reach),
        [spot(disc, true, "show"), ...earlier.map((d) => spot(d, false, `h${d.node.id}`))],
        () => blurred(ordered.filter((piece) => touches(piece, sources))),
        { show: spotOf(disc), hide: earlier.map(spotOf) },
        {
          className: "part bead",
          "data-node": n.id,
          style: {
            transformOrigin: origin(n),
            ...vars({
              "--bdur": `${minDur + noise(seed, k) * (maxDur - minDur)}s`,
              "--bdelay": `${-noise(seed, k + 1) * BEAD_BREATH_MAX_DELAY}s`,
              "--bgrow": 1 + BEAD_BREATH_GROW * s,
              "--sgrow": 1 + SWELL_GROW * s,
            }),
          },
        },
      );
    });

    return (
      <div
        key={li}
        className="layer"
        data-glow-layer={li}
        style={vars({
          "--lo": layer.lo,
          "--hi": layer.hi,
          "--dur": `${layer.breathSeconds}s`,
          "--delay": `${-noise(seed, 1000 + li) * layer.breathSeconds}s`,
        })}
      >
        {rest}
        {beads}
      </div>
    );
  });

  const popDelay = (i: number) => vars({ "--d0": `${IGNITION_BEAD_DELAY_SECONDS + i * IGNITION_STAGGER_SECONDS}s` });
  const coreDot = (n: DiagramNode, i: number, r: number, fill: string, key: string) => (
    <circle key={key} className="core-dot" cx={n.x} cy={n.y} r={r} fill={fill} style={popDelay(i)} />
  );

  const element = (
    <>
      <div className="glow">{layers}</div>
      <svg className="core" viewBox={geometry.viewBox} overflow="visible">
        <defs>
          <filter id={`${id}-blur-core`} x="-100%" y="-100%" width="300%" height="300%">
            <feGaussianBlur stdDeviation={CORE_SOFT_BLUR} />
          </filter>
          <radialGradient id={`${id}-bead`}>{renderStops(beadStops(color))}</radialGradient>
          <radialGradient id={`${id}-bead-light`}>{renderStops(WHITE_BEAD_STOPS)}</radialGradient>
          <radialGradient id={`${id}-center`}>{renderStops(CENTER_STOPS)}</radialGradient>
          {/* degradê da cor ao longo da linha: forte na bolinha, some no fim do vazamento */}
          {resolved.bleeds.map((bl, bi) => (
            <linearGradient
              key={bi}
              id={`${id}-bleed${bi}`}
              gradientUnits="userSpaceOnUse"
              x1={bl.from.x}
              y1={bl.from.y}
              x2={bl.to.x}
              y2={bl.to.y}
            >
              {renderStops(BLEED_STOPS(hue))}
            </linearGradient>
          ))}
        </defs>
        {/* núcleo: corpo da esfera, depois o filamento branco (formas e linhas), depois o miolo */}
        {geometry.nodes.map((n, i) => coreDot(n, i, n.r, beadFill(resolved.isNodePainted(n.id)), `body${n.id}`))}
        {geometry.shapes.map((s, si) =>
          s.kind === "ellipse" ? (
            <g key={`cs${si}`}>
              <ellipse
                cx={s.cx}
                cy={s.cy}
                rx={s.rx}
                ry={s.ry}
                fill="none"
                stroke={LIGHT}
                strokeWidth={CORE_SOFT_LINE_WIDTH}
                strokeOpacity={CORE_SOFT_LINE_OPACITY}
                filter={ref("blur-core")}
              />
              <ellipse cx={s.cx} cy={s.cy} rx={s.rx} ry={s.ry} fill="none" stroke={LIGHT} strokeWidth={CORE_LINE_WIDTH} />
            </g>
          ) : (
            <path key={`cs${si}`} d={s.d} fill={LIGHT} />
          ),
        )}
        {geometry.segments.map(([a, b], i) => {
          const A = byId.get(a)!;
          const B = byId.get(b)!;
          const style = vars({
            "--len": Math.hypot(B.x - A.x, B.y - A.y),
            "--d0": `${i * IGNITION_STAGGER_SECONDS}s`,
          });
          return (
            <g key={`cl${a}-${b}`}>
              <line
                className="core-line"
                x1={A.x}
                y1={A.y}
                x2={B.x}
                y2={B.y}
                stroke={LIGHT}
                strokeWidth={CORE_SOFT_LINE_WIDTH}
                strokeOpacity={CORE_SOFT_LINE_OPACITY}
                filter={ref("blur-core")}
                style={style}
              />
              <line
                className="core-line"
                x1={A.x}
                y1={A.y}
                x2={B.x}
                y2={B.y}
                stroke={LIGHT}
                strokeWidth={CORE_LINE_WIDTH}
                style={style}
              />
            </g>
          );
        })}
        {geometry.nodes.map((n, i) => coreDot(n, i, n.r * CORE_CENTER_SCALE, ref("center"), `center${n.id}`))}
      </svg>
    </>
  );
  return { element, plan };
}

const layerBreathe = keyframes`
  0%, 100% { opacity: var(--lo); }
  50% { opacity: var(--hi); }
`;
const beadBreathe = keyframes`
  0%, 100% { transform: scale(1); }
  50% { transform: scale(var(--bgrow)); }
`;
const beadSwell = keyframes`
  0%, 100% { transform: scale(1); }
  50% { transform: scale(var(--sgrow)); }
`;
const drawLine = keyframes`
  to { stroke-dashoffset: 0; }
`;
const popBead = keyframes`
  to { transform: scale(1); }
`;
const glowIn = keyframes`
  to { opacity: 1; }
`;

// A raiz preenche o contêiner (como o <svg> de antes, que os diagramas da ficha esticam a 100%) e é
// contêiner de tamanho: a origem da escala de cada bolinha é calculada em cqw/cqh. Estado final (sem movimento) é o padrão; as animações só entram
// com data-motion="on".
const Root = styled.div`
  position: relative;
  display: block;
  width: 100%;
  height: 100%;
  container-type: size;

  line {
    stroke-linecap: round;
    fill: none;
  }

  .glow,
  .layer {
    position: absolute;
    inset: 0;
  }

  /* a luz passa da caixa do diagrama (o pedaço do resto vai ~3σ além dos discos): não pega clique nem
     seleção do que está em volta */
  .glow {
    pointer-events: none;
    user-select: none;
  }

  /* a soma dos pedaços acontece dentro da camada, nunca com o que está atrás dela */
  .layer {
    opacity: var(--hi);
    isolation: isolate;
  }

  .part,
  .part > svg,
  .core {
    position: absolute;
    inset: 0;
    display: block;
    width: 100%;
    height: 100%;
    overflow: visible;
  }

  .part {
    mix-blend-mode: plus-lighter;
  }

  &[data-held] .glow {
    display: none;
  }

  .part[data-image] {
    inset: 0 auto auto 0;
    background-size: 100% 100%;
    background-repeat: no-repeat;
  }

  .core-dot {
    transform-box: fill-box;
    transform-origin: center;
  }

  &[data-motion="on"] {
    .layer {
      animation: ${layerBreathe} var(--dur) ease-in-out calc(var(--delay) - var(--late, 0s)) infinite;
    }
    .bead {
      animation: ${beadBreathe} var(--bdur) ease-in-out calc(var(--bdelay) - var(--late, 0s)) infinite;
    }
    .bead.swell {
      animation: ${beadSwell} ${SWELL_DURATION_MS / 1000}s ease-in-out 1;
    }
    .core-line {
      stroke-dasharray: var(--len);
      stroke-dashoffset: var(--len);
      animation: ${drawLine} ${IGNITION_LINE_SECONDS}s ease-out var(--d0) forwards;
    }
    .core-dot {
      transform: scale(0);
      animation: ${popBead} ${IGNITION_BEAD_POP_SECONDS}s ease-out var(--d0) forwards;
    }
    .glow {
      opacity: 0;
      animation: ${glowIn} ${IGNITION_GLOW_SECONDS}s ease-out calc(${IGNITION_GLOW_DELAY_SECONDS}s - var(--late, 0s)) forwards;
    }
  }

  /* só as peças animadas: um seletor com * recalcularia o estilo do desenho inteiro a cada pausa */
  &[data-paused="true"] {
    .layer,
    .bead,
    .core-line,
    .core-dot,
    .glow {
      animation-play-state: paused !important;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    &[data-motion="on"] {
      .layer,
      .bead,
      .bead.swell,
      .core-line,
      .core-dot,
      .glow {
        animation: none;
      }
      .glow {
        opacity: 1;
      }
      .core-line {
        stroke-dashoffset: 0;
      }
      .core-dot {
        transform: none;
      }
    }
  }
`;
