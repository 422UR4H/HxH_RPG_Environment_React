import { memo, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type JSX, type ReactElement } from "react";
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
import { makeGlowImages, type Box, type Drawing, type GlowImages, type LayerPlan, type Spot } from "./glowBitmaps";
import { HUE, type DiagramColor } from "./diagramColor";
import { useIgnition } from "./useIgnition";

export type { DiagramColor } from "./diagramColor";

export interface GlowDiagramProps {
  geometry: DiagramGeometry;
  color: DiagramColor;
  staticLight?: boolean;
  paint?: PaintSpec; // padrão "all"
  label?: string; // com rótulo vira role="img"; sem, é decorativo (aria-hidden)
}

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

function GlowDiagram({ geometry, color, paint = "all", label, staticLight = false }: GlowDiagramProps): JSX.Element {
  const rawId = useId();
  const id = rawId.replace(/[^a-zA-Z0-9]/g, "");
  const seed = hashSeed(rawId);
  const rootRef = useRef<HTMLDivElement>(null);
  const [reducedMotion, setReduced] = useState(prefersReducedMotion);
  const reduced = staticLight || reducedMotion;
  const trace = !reduced && paint === "all";
  const [visible, setVisible] = useState(true);
  const shown = useRef(true);
  const resumers = useRef<(() => void)[]>([]);
  // Um capítulo das regras pode passar a espera inteira abaixo da dobra.
  // Só liberar os recortes quando o traço sair de cena, mesmo numa retomada.
  const ready = useCallback(() => shown.current && !rootRef.current?.hasAttribute("data-igniting"), []);
  const resumeBitmaps = useCallback(() => {
    if (ready()) resumers.current.splice(0).forEach((resume) => resume());
  }, [ready]);
  const onContact = useCallback(() => {
    // O quadro de contato já mostra o SVG e inicia a dissipação.
    if (resumers.current.length) requestAnimationFrame(resumeBitmaps);
  }, [resumeBitmaps]);
  const ignition = useIgnition(rootRef, geometry, color, trace, onContact);
  useEffect(() => {
    const media = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!media) return;
    const update = () => setReduced(media.matches);
    media.addEventListener?.("change", update);
    return () => media.removeEventListener?.("change", update);
  }, []);
  // Quando começou o inchaço em curso de cada bolinha e quando a respiração dela recomeçou depois do
  // último inchaço: quem entra depois (alignBeads) segue do mesmo ponto. O inchaço guarda o tempo da
  // página (nunca atravessa uma pausa: sair da tela o encerra); o recomeço guarda o passo da
  // respiração da camada naquele instante, que a pausa fora da tela não muda (o navegador empurra o
  // início de todas as animações juntas pelo tempo da pausa).
  const swelling = useRef(new Map<string, number>());
  const rebreathed = useRef(new Map<string, number>());

  // Fora da tela: pausa as animações CSS e o inchaço.
  // Escondido por display: none num ancestral (a ficha fechada), a luz fica fora do desenho
  // (data-held). Ao reaparecer, o primeiro quadro já leva a ficha inteira para estilo e layout: a luz
  // (invisível nesse começo, a ignição a acende depois) entra no quadro seguinte, com os atrasos das
  // animações descontados do tempo entre os dois (--late), para acender e respirar no mesmo tempo.
  useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof IntersectionObserver === "undefined") {
      resumeBitmaps();
      return;
    }
    let frame = 0;
    const observer = new IntersectionObserver(([entry]) => {
      shown.current = entry.isIntersecting;
      ignition.current?.visibility(entry.isIntersecting);
      if (entry.isIntersecting) resumeBitmaps();
      const { width, height } = entry.boundingClientRect;
      if (width === 0 && height === 0) {
        cancelAnimationFrame(frame);
        frame = 0;
        root.setAttribute("data-held", "");
        // escondida, a luz recomeça tudo junto ao voltar
        rebreathed.current.clear();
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
  }, [ignition, trace, geometry, color, resumeBitmaps]);

  // A cada pouco, uma bolinha (em todas as camadas) abre o halo um pouco mais.
  useEffect(() => {
    const root = rootRef.current;
    if (!root || reduced || !visible) return;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const swells = swelling.current;
    const rebreaths = rebreathed.current;
    const interval = setInterval(() => {
      if (prefersReducedMotion()) return;
      const node = geometry.nodes[Math.floor(Math.random() * geometry.nodes.length)];
      if (!node) return;
      const beads = root.querySelectorAll(`.bead[data-node="${node.id}"]`);
      if (Array.from(beads).some((b) => b.classList.contains("swell"))) return;
      beads.forEach((b) => b.classList.add("swell"));
      startsNow(swells, node.id);
      const t = setTimeout(() => {
        // de novo pelo seletor: quem entrou no meio do inchaço (alignBeads) também sai dele
        swells.delete(node.id);
        restartsNow(root, rebreaths, node.id);
        root.querySelectorAll(`.bead[data-node="${node.id}"]`).forEach((b) => b.classList.remove("swell"));
        timers.delete(t);
      }, SWELL_DURATION_MS);
      timers.add(t);
    }, SWELL_INTERVAL_MS);
    return () => {
      clearInterval(interval);
      timers.forEach(clearTimeout);
      // o inchaço interrompido (fora da tela) também faz a respiração recomeçar: guarda o recomeço
      swells.forEach((_, node) => restartsNow(root, rebreaths, node));
      swells.clear();
      root.querySelectorAll(".swell").forEach((b) => b.classList.remove("swell"));
    };
  }, [reduced, visible, geometry]);

  // A luz vetorial que volta (desenho novo depois dos bitmaps): as bolinhas dela entram no passo de
  // antes. Na primeira montagem tudo nasce junto e não há o que acertar (nem estilo para forçar no
  // meio do abrir da ficha).
  const hadImages = useRef(false);
  const alignVector = useCallback((svg: SVGSVGElement | null) => {
    const layer = svg?.parentElement;
    if (layer && hadImages.current) alignBeads(layer, svg.querySelectorAll(".bead"), swelling.current, rebreathed.current);
  }, []);

  // A ficha re-renderiza a cada tecla: o desenho só muda com geometria, pintura, cor ou id.
  const vector = useMemo(
    () => drawDiagram(geometry, color, paint, id, seed, undefined, alignVector),
    [geometry, color, paint, id, seed, alignVector],
  );
  const [bitmaps, setBitmaps] = useState<{ for: Drawing; images: GlowImages } | null>(null);
  const images = bitmaps?.for === vector ? bitmaps.images : undefined;
  // A troca pelos bitmaps: os pedaços das bolinhas (sem animação enquanto vazios) entram no passo
  // em que as bolinhas da luz vetorial estavam, antes do primeiro quadro com a imagem.
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!images || !root) return;
    hadImages.current = true;
    root.querySelectorAll(".layer").forEach((layer) => {
      alignBeads(layer, layer.querySelectorAll(".part.bead"), swelling.current, rebreathed.current);
    });
  }, [images]);
  // Os pedaços (vazios) das bolinhas entram quando começa a primeira geração de bitmaps, não no quadro
  // em que a ficha abre: esse quadro monta só a luz de antes. Dali em diante ficam sempre montados.
  const [partsMounted, setPartsMounted] = useState(false);
  const content = useMemo(
    () =>
      images
        ? drawDiagram(geometry, color, paint, id, seed, images).element
        : partsMounted
          ? drawDiagram(geometry, color, paint, id, seed, undefined, alignVector, true).element
          : vector.element,
    [vector, images, partsMounted, alignVector, geometry, color, paint, id, seed],
  );

  // Guardar a última medida visível em pixels do aparelho. Fechar a ficha
  // (tamanho zero) e reabrir sem mudar o tamanho preserva os bitmaps.
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      ignition.current?.resize(width, height);
      const dpr = window.devicePixelRatio;
      if (width > 0 && height > 0)
        setSize((old) =>
          old?.width === width * dpr && old.height === height * dpr ? old : { width: width * dpr, height: height * dpr },
        );
    });
    observer.observe(root);
    return () => observer.disconnect();
  }, [ignition, trace, geometry, color]);

  // Cada pedaço vira um bitmap, desenhado uma vez a partir do mesmo SVG (glowBitmaps). Sem isso, abrir
  // a ficha (display: none apaga o que estava desenhado) refazia um desfoque por pedaço. Até os
  // bitmaps ficarem prontos (e sem canvas, nos testes), vale o desenho vetorial.
  const source = useRef<{ for: Drawing; markup: string[]; defs: string } | null>(null);
  const urls = useRef<string[]>([]);
  useEffect(() => {
    const root = rootRef.current;
    if (!root || !size) return;
    const view = parseViewBox(geometry.viewBox);
    const unitPx = Math.min(size.width / view.w, size.height / view.h);
    let cancelled = false;
    // Só com o desenho parado um pouco: nem no meio do abrir da ficha, nem a cada clique da edição.
    const waiting = resumers.current;
    const whenReady = () => (ready() ? Promise.resolve() : new Promise<void>((resume) => waiting.push(resume)));
    const timer = setTimeout(async () => {
      await whenReady();
      if (cancelled) return;
      setPartsMounted(true);
      // Lido só agora (ler o SVG custa, e não no quadro em que a ficha abre). Sem bitmaps deste
      // desenho, o vetorial dele é o que está no DOM: guarda o SVG de cada camada.
      if (source.current?.for !== vector) {
        const markup = Array.from(root.querySelectorAll("g[data-source]"), (g) => g.innerHTML);
        if (markup.length !== vector.plan.length) return;
        source.current = { for: vector, markup, defs: root.querySelector(".core defs")?.innerHTML ?? "" };
      }
      const { markup, defs } = source.current;
      // Só a primeira entrada troca uma camada por vez. Numa nova medida,
      // conservar todas as imagens anteriores até a substituição completa.
      const progressive = root.hasAttribute("data-traced") && !urls.current.length;
      const { plan } = vector;
      const batch = progressive ? 1 : plan.length;
      let images: GlowImages = [];
      for (let i = 0; i < plan.length; i += batch) {
        const made = await makeGlowImages(
          plan.slice(i, i + batch), markup.slice(i, i + batch), defs, unitPx, () => cancelled, whenReady,
        );
        if (!made) return;
        const fresh = made.flat().map((image) => image.url);
        if (cancelled) {
          fresh.forEach((url) => URL.revokeObjectURL(url));
          return;
        }
        const old = urls.current;
        urls.current = progressive ? [...old, ...fresh] : fresh;
        images = [...images, ...made];
        setBitmaps({ for: vector, images });
        // As camadas já instaladas pertencem ao componente até a próxima troca ou desmontagem.
        if (!progressive && old.length) {
          requestAnimationFrame(() => requestAnimationFrame(() => old.forEach((url) => URL.revokeObjectURL(url))));
        }
      }
    }, GLOW_BITMAP_DELAY_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      // quem esperava a ficha abrir segue, vê o cancelamento e para
      waiting.splice(0).forEach((resume) => resume());
    };
  }, [vector, size, geometry, ready]);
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

interface Disc {
  node: DiagramNode;
  r: number;
}

const timelineNow = () => Number(document.timeline?.currentTime ?? performance.now());
// A animação que entra por uma classe começa no quadro seguinte: guarda o tempo dele.
const startsNow = (starts: Map<string, number>, key: string) => {
  starts.set(key, timelineNow());
  requestAnimationFrame(() => {
    if (starts.has(key)) starts.set(key, timelineNow());
  });
};

// O passo da respiração da camada (o tempo dela desde que começou); pausada, o passo em que parou.
const layerBreathTime = (root: Element) => {
  const layer = root.querySelector(".layer");
  if (!layer || typeof layer.getAnimations !== "function") return null;
  const time = layer.getAnimations()[0]?.currentTime;
  return typeof time === "number" ? time : null;
};
// A respiração que recomeça depois de um inchaço, como startsNow, guardada no passo da camada: o
// navegador empurra o início de toda animação pausada fora da tela pelo tempo da pausa, e o passo
// continua valendo depois dela. Sem o passo (camada fora do desenho), a bolinha segue a camada.
const restartsNow = (root: Element, restarts: Map<string, number>, key: string) => {
  const record = () => {
    const time = layerBreathTime(root);
    if (time === null) restarts.delete(key);
    else restarts.set(key, time);
  };
  record();
  requestAnimationFrame(() => {
    if (restarts.has(key)) record();
  });
};

// Respiração e inchaço das bolinhas que acabam de entrar (círculos da luz vetorial, pedaços que
// ganham a imagem) no passo das que estavam: todas nasceram junto com a respiração da camada, que
// nunca para, então o mesmo início dá o mesmo passo; o inchaço em curso segue de quando começou, e a
// respiração que recomeçou depois de um inchaço, do passo da camada em que recomeçou.
function alignBeads(
  layer: Element,
  beads: NodeListOf<Element>,
  swelling: Map<string, number>,
  rebreathed: Map<string, number>,
) {
  if (typeof layer.getAnimations !== "function") return;
  const [breath] = layer.getAnimations();
  // pausada (fora da tela), a respiração não diz o passo, e mexer no início a soltaria da pausa
  if (!breath || breath.startTime === null || breath.playState === "paused") return;
  beads.forEach((bead) => {
    const node = (bead as HTMLElement | SVGElement).dataset.node ?? "";
    const swellAt = swelling.get(node);
    if (swellAt !== undefined) bead.classList.add("swell");
    const restartedAt = rebreathed.get(node);
    const start = Number(breath.startTime);
    // uma animação por bolinha: a do inchaço substitui a da respiração enquanto dura
    bead.getAnimations().forEach((animation) => {
      animation.startTime = swellAt ?? (restartedAt === undefined ? start : start + restartedAt);
    });
  });
}

// Desenho puro do diagrama (camadas de luz, defs e núcleo); memorizado no componente.
//
// Sem os bitmaps (`images`), cada camada é a luz de antes: um grupo desfocado com todas as peças e as
// bolinhas respirando dentro dele. Barato de montar (a ficha abre como antes), caro por quadro (o
// navegador desfoca a camada de novo a cada passo da respiração). Com os bitmaps (glowBitmaps), a
// mesma luz vem cortada depois do desfoque em pedaços que somam 1 (um por bolinha e o resto), cada um
// uma imagem; a respiração da bolinha é `transform` no pedaço dela e a da camada, `opacity` no grupo,
// as duas no compositor. `withParts`: os pedaços das bolinhas já montados (vazios, fora do desenho)
// antes da imagem, para a troca só pôr a imagem neles (ver alignBeads no componente).
// `onVector`: chamado com o <svg> de cada camada vetorial que entra (ver alignVector no componente).
// Ver src/features/diagrams/CLAUDE.md (o que foi medido e por que cada escolha).
function drawDiagram(
  geometry: DiagramGeometry,
  color: DiagramColor,
  paint: PaintSpec,
  id: string,
  seed: number,
  images?: GlowImages,
  onVector?: (svg: SVGSVGElement | null) => void,
  withParts = !!images,
): Drawing {
  const plan: LayerPlan[] = [];
  const resolved = resolvePaint(geometry, paint);
  const hue = HUE[color];
  const byId = new Map(geometry.nodes.map((n) => [n.id, n]));
  const widen = !resolved.all;
  const view = parseViewBox(geometry.viewBox);

  const ref = (name: string) => `url(#${id}-${name})`;
  const beadFill = (painted: boolean) => (painted ? ref("bead") : ref("bead-light"));
  // Unidade do viewBox em unidades da raiz (contêiner de tamanho), com o "meet" do <svg>: escala = a
  // menor das duas, centrado. Posiciona os pedaços com imagem exatamente onde o <svg> os desenharia.
  const unit = `min(100cqw, ${(view.w / view.h) * 100}cqh) / ${view.w}`;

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
    const pieces: [boolean, ReactElement][] = [];
    const discs: Disc[] = [];
    geometry.shapes.forEach((s, si) => {
      const p = resolved.all;
      pieces.push([p, shapeHalo(s, layer.line, p ? hue : HALO, `s${si}`)]);
    });
    geometry.segments.forEach(([a, b]) => {
      const A = byId.get(a)!;
      const B = byId.get(b)!;
      const p = resolved.isSegmentPainted(a, b);
      pieces.push([
        p,
        <line
          key={`l${a}-${b}`}
          data-segment={`${a}-${b}`}
          x1={A.x}
          y1={A.y}
          x2={B.x}
          y2={B.y}
          stroke={p ? hue : HALO}
          strokeWidth={layer.line * (p && widen ? PAINTED_LINE_SCALE : 1)}
          strokeLinecap="round"
        />,
      ]);
    });
    // A respiração de cada bolinha (a mesma no círculo do grupo e no pedaço dela).
    const breath = (n: DiagramNode, ni: number) => {
      const s = n.r / BEAD_REFERENCE_RADIUS;
      const k = li * 100 + ni * 3;
      const [minDur, maxDur] = BEAD_BREATH_SECONDS;
      return vars({
        "--bdur": `${minDur + noise(seed, k) * (maxDur - minDur)}s`,
        "--bdelay": `${-noise(seed, k + 1) * BEAD_BREATH_MAX_DELAY}s`,
        "--bgrow": 1 + BEAD_BREATH_GROW * s,
        "--sgrow": 1 + SWELL_GROW * s,
      });
    };
    geometry.nodes.forEach((n, ni) => {
      const p = resolved.isNodePainted(n.id);
      const r = n.r * layer.ring * (p && widen ? PAINTED_BEAD_SCALE : 1);
      discs.push({ node: n, r });
      pieces.push([
        p,
        <circle key={`c${n.id}`} className="bead" data-node={n.id} cx={n.x} cy={n.y} r={r} fill={p ? hue : HALO} style={breath(n, ni)} />,
      ]);
    });
    const ordered = [
      // branco primeiro, colorido por cima, e o vazamento por último
      ...pieces.filter(([p]) => !p).map(([, el]) => el),
      ...pieces.filter(([p]) => p).map(([, el]) => el),
      ...resolved.bleeds.map((bl, bi) => (
        <line
          key={`b${bi}`}
          x1={bl.from.x}
          y1={bl.from.y}
          x2={bl.to.x}
          y2={bl.to.y}
          stroke={ref(`bleed${bi}`)}
          strokeWidth={layer.line * BLEED_LINE_SCALE}
          strokeLinecap="round"
        />
      )),
    ];

    const margin = REGION_SIGMAS * layer.blur;
    const feather = BEAD_REGION_FEATHER_SIGMAS * layer.blur;
    const featherReach = REGION_SIGMAS * feather;
    const square = (n: DiagramNode, half: number): Box => ({ x: n.x - half, y: n.y - half, w: 2 * half, h: 2 * half });
    // Região de saída de cada bolinha: o disco dela e o começo do halo, com borda esfumada (o perfil
    // exato do disco desfocado por 1σ, featherProfile). As máscaras somam 1: o resto mostra tudo menos
    // os discos; cada bolinha mostra o seu menos os das bolinhas anteriores que encostam nele.
    const outR = (d: Disc) => d.r + BEAD_REGION_EXTRA_SIGMAS * layer.blur;
    const spotOf = (d: Disc): Spot => ({ cx: d.node.x, cy: d.node.y, radius: outR(d), sigma: feather });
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
    const layerPlan: LayerPlan = {
      box: restBox,
      blur: layer.blur,
      parts: [
        { box: restBox, hide: discs.map(spotOf) },
        ...discs.map((disc, ni) => {
          const reach = outR(disc) + featherReach;
          const earlier = discs
            .slice(0, ni)
            .filter((d) => Math.hypot(d.node.x - disc.node.x, d.node.y - disc.node.y) < outR(d) + featherReach + reach);
          return { box: square(disc.node, reach), show: spotOf(disc), hide: earlier.map(spotOf) };
        }),
      ],
    };
    plan.push(layerPlan);
    const layerImages = images?.[li];

    // O pedaço com a imagem: a caixa dele no viewBox, posta com translate (left/top arredondariam ao
    // pixel e deslocariam a luz) e a origem da respiração em % da caixa.
    const placed = (pi: number, center?: DiagramNode): CSSProperties => {
      const image = layerImages?.[pi];
      if (!image) return {};
      const { box } = image;
      return {
        backgroundImage: `url(${image.url})`,
        translate: `calc(50cqw + ${unit} * ${box.x - view.x - view.w / 2}) calc(50cqh + ${unit} * ${box.y - view.y - view.h / 2})`,
        width: `calc(${unit} * ${box.w})`,
        height: `calc(${unit} * ${box.h})`,
        ...(center && {
          transformOrigin: `${((center.x - box.x) / box.w) * 100}% ${((center.y - box.y) / box.h) * 100}%`,
        }),
      };
    };
    const imageFlag = layerImages ? { "data-image": "" } : {};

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
        {layerImages ? (
          <div key="r" className="part" {...imageFlag} style={placed(0)} />
        ) : (
          <svg key="v" className="vector" viewBox={geometry.viewBox} overflow="visible" ref={onVector}>
            <filter id={`${id}-f${li}`} filterUnits="userSpaceOnUse" x={restBox.x} y={restBox.y} width={restBox.w} height={restBox.h}>
              <feGaussianBlur stdDeviation={layer.blur} />
            </filter>
            <g filter={`url(#${id}-f${li})`} data-source={li}>
              {ordered}
            </g>
          </svg>
        )}
        {/* um pedaço por bolinha: vazio até a imagem chegar */}
        {withParts &&
          discs.map(({ node: n }, ni) => (
            <div
              key={`n${ni}`}
              className="part bead"
              data-node={n.id}
              {...imageFlag}
              style={{ ...breath(n, ni), ...placed(ni + 1, n) }}
            />
          ))}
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
  .vector,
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

  /* só com movimento: a luz entra apagada (a ignição a acende depois), então segurá-la um quadro não
     aparece. Sem movimento ela já está acesa e vem no mesmo quadro da ficha (ver a mídia abaixo). */
  &[data-motion="on"][data-held] .glow {
    display: none;
  }

  .part[data-image] {
    inset: 0 auto auto 0;
    background-size: 100% 100%;
    background-repeat: no-repeat;
  }

  /* sem a imagem, o pedaço fica fora do desenho (nem estilo nem animação ao abrir a ficha): a luz é
     a do grupo vetorial, e a troca acerta o passo dele (alignBeads) */
  .part:not([data-image]) {
    display: none;
  }

  circle.bead,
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
  }

  &[data-traced] {
    isolation: isolate;
    /* Mantém o mesmo arredondamento das bordas que a animação SVG
       de escala deixava no compositor depois de terminar. */
    .core-dot {
      will-change: transform;
    }
    > canvas {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      pointer-events: none;
    }
    &[data-igniting] .glow, &[data-igniting] .core { display: none; }
  }

  &[data-motion="on"]:not([data-traced]) {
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
      &[data-held] .glow {
        display: block;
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
