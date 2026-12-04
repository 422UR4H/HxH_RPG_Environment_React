// A borda esfumada das regiões do GlowDiagram: um disco desfocado. Desenhado como gradiente radial
// com o perfil exato do disco desfocado, em vez de um filtro de desfoque: o filtro custava um desfoque
// por bolinha a cada vez que a ficha abria (a máscara é desenhada de novo), o gradiente não.

// I0(x)·e^(−x): Bessel modificada de ordem 0, já escalada para não estourar (Abramowitz e Stegun 9.8.1–2).
function besselI0Scaled(x: number): number {
  if (x < 3.75) {
    const t = (x / 3.75) ** 2;
    const i0 = 1 + t * (3.5156229 + t * (3.0899424 + t * (1.2067492 + t * (0.2659732 + t * (0.0360768 + t * 0.0045813)))));
    return i0 * Math.exp(-x);
  }
  const t = 3.75 / x;
  const poly =
    0.39894228 +
    t * (0.01328592 + t * (0.00225319 + t * (-0.00157565 + t * (0.00916281 + t * (-0.02057706 + t * (0.02635537 + t * (-0.01647633 + t * 0.00392377)))))));
  return poly / Math.sqrt(x);
}

/** Quanto de um disco de raio `radius`, desfocado por uma gaussiana de desvio `sigma`, chega à distância `rho` do centro. */
export function blurredDisc(rho: number, radius: number, sigma: number): number {
  const s2 = sigma * sigma;
  // Integral radial: ∫₀ᴿ (r/σ²)·e^(−(ρ−r)²/2σ²)·I0e(ρr/σ²) dr, por Simpson (o integrando é suave).
  const f = (r: number) => (r / s2) * Math.exp(-((rho - r) ** 2) / (2 * s2)) * besselI0Scaled((rho * r) / s2);
  const n = 128;
  const h = radius / n;
  let sum = f(0) + f(radius);
  for (let i = 1; i < n; i++) sum += (i % 2 ? 4 : 2) * f(i * h);
  return Math.min(1, Math.max(0, (sum * h) / 3));
}

const FEATHER_REACH_SIGMAS = 3;
// Erro máximo entre o gradiente (linear entre paradas) e o perfil: meio nível de 8 bits.
const FEATHER_TOLERANCE = 0.5 / 255;

/**
 * Paradas de um gradiente radial (raio `radius` + 3σ) que reproduz o disco desfocado: só as necessárias
 * para a interpolação linear entre elas não se afastar do perfil mais que meio nível de 8 bits.
 */
export function featherStops(radius: number, sigma: number): { radius: number; stops: { offset: number; opacity: number }[] } {
  const outer = radius + FEATHER_REACH_SIGMAS * sigma;
  const value = (rho: number) => blurredDisc(rho, radius, sigma);
  const points: [number, number][] = [[0, value(0)]];
  // Divide o trecho ao meio enquanto a reta entre as pontas errar mais que a tolerância (em 3 pontos).
  const refine = (a: number, va: number, b: number, vb: number, depth: number) => {
    const probes = [0.25, 0.5, 0.75].map((t) => a + (b - a) * t);
    const off = probes.some((rho) => Math.abs(va + ((vb - va) * (rho - a)) / (b - a) - value(rho)) > FEATHER_TOLERANCE);
    if (off && depth < 10) {
      const mid = (a + b) / 2;
      const vm = value(mid);
      refine(a, va, mid, vm, depth + 1);
      refine(mid, vm, b, vb, depth + 1);
    } else points.push([b, vb]);
  };
  refine(0, points[0][1], outer, value(outer), 0);
  return { radius: outer, stops: points.map(([rho, opacity]) => ({ offset: rho / outer, opacity })) };
}
