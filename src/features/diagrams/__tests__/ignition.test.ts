import { expect, it, vi } from "vitest";
import { MENTAL_GEOMETRY as mental, PHYSICAL_GEOMETRY as physical, NEN_PRINCIPLES_GEOMETRY as nen } from "../geometry";
import { createTimeline, beadLight } from "../ignitionTimeline";
import { haloProfile } from "../ignitionTextures";
import * as feather from "../featherProfile";
import { GLOW_LAYERS } from "../glowLayers";
import { createIgnition } from "../ignition";

it("puts all six outer beads on the circle shared with the resting diagram", () => {
  const ring = nen.shapes[0];
  if (ring.kind !== "ellipse") throw new Error("Missing Nen ring");
  const { cx, cy, rx, ry } = ring;
  expect(rx).toBe(ry);
  expect([cx, cy, rx]).toEqual([630.2, 511.87, 495]);
  for (const id of ["Ken", "Ryu", "En", "Kou", "Shu", "In"]) {
    const { x, y } = nen.nodes.find(node => node.id === id)!;
    expect(Math.abs(Math.hypot(x - cx, y - cy) - rx)).toBeLessThan(0.001);
  }
});

it("closes both diamonds at the first rim contact with both bottom beads at peak", () => {
  const left = createTimeline(physical);
  const right = createTimeline(mental);
  expect(left.duration).toBe(right.duration);
  expect(left.duration).toBeCloseTo(829.19049, 4);
  for (const timeline of [left, right]) {
    const bottom = timeline.beads[2];
    expect(beadLight(bottom, timeline.duration - 30)).toBeUndefined();
    expect(beadLight(bottom, timeline.duration - 1)?.power).toBeLessThan(1);
    expect(beadLight(bottom, timeline.duration)).toMatchObject({ scale: 1, power: 1 });
  }
});

it("travels at constant speed through the intermediate physical beads", () => {
  const { lines } = createTimeline(physical);
  expect(lines).toHaveLength(8);
  for (const { from, to, start, end } of lines) {
    const speed = Math.hypot(to.x - from.x, to.y - from.y) / (end - start);
    expect(speed).toBeCloseTo(1.348, 3);
  }
});

it("reaches each outer bead by angle and closes at the rim without reigniting Shu", () => {
  const { duration, beads } = createTimeline(nen);
  expect(duration).toBeCloseTo(1882.9147, 4);
  const times = { Ten: 0, Shu: 342, Ren: 393.3, En: 589.8143, Ken: 837.6287,
    Gyo: 955.7, Zts: 1113.4, Ryu: 1121, Kou: 1368.8143, In: 1616.6287 };
  for (const [id, expected] of Object.entries(times)) {
    const bead = beads.find(({ node }) => node.id === id)!;
    expect(bead.start).toBeCloseTo(expected, 3);
    expect(beadLight(bead, expected - 1)).toBeUndefined();
  }
  const shu = beads.find(({ node }) => node.id === "Shu")!;
  expect(beadLight(shu, 402)?.power).toBe(1);
  expect(beadLight(shu, 844.5)?.power).toBeCloseTo(0.25);
  expect(beadLight(shu, duration)?.power).toBe(0);
});

it("keeps the soft line tip and the stroke on the same continuous glow profile", () => {
  const line = haloProfile(0);
  expect(line[0].opacity).toBeCloseTo(186 / 255, 3);
  expect(line.length).toBeLessThanOrEqual(16);
  expect(line[line.length - 1].opacity).toBe(0);
  expect(haloProfile(34.1)[0].opacity).toBeGreaterThan(line[0].opacity);
});

it("leaves the resting diagram in charge without a drawing context", () => {
  const canvas = document.createElement("canvas");
  canvas.getContext = () => null;
  expect(createIgnition(canvas, physical, "physical")).toBeUndefined();
});

// Aproximação de Abramowitz e Stegun 7.1.26 para a integral da gaussiana na faixa da linha.
function erf(x: number) {
  const t = 1 / (1 + 0.3275911 * Math.abs(x));
  const poly = ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t;
  return Math.sign(x) * (1 - poly * Math.exp(-x * x));
}

// Raio zero é a linha. Compor a cobertura das quatro camadas na opacidade média
// permite usar a mesma luz durante todo o traçado sem desfocar nada por quadro.
function calculateProfile(radius: number) {
  const profile = Array.from({ length: 61 }, (_, i) => {
    const distance = (radius ? 280 : 180) * (i / 60) ** 1.5;
    let transmission = 1;
    for (const { blur, line, ring, hi, lo } of GLOW_LAYERS) {
      const sigma = Math.SQRT2 * blur;
      const coverage = radius ? feather.blurredDisc(distance, radius * ring, blur)
        : (erf((line / 2 + distance) / sigma) + erf((line / 2 - distance) / sigma)) / 2;
      transmission *= 1 - coverage * (hi + lo) / 2;
    }
    return { distance, opacity: Math.round((1 - transmission) * 255) / 255 };
  });
  return profile;
}

it("keeps all 244 halo samples within one alpha step without integrating on the first frame", () => {
  const radii = new Set([0, ...[physical, mental, nen].flatMap(g => g.nodes.map(n => n.r))]);
  const integrate = vi.spyOn(feather, "blurredDisc");
  const profiles = Array.from(radii, radius => haloProfile(radius));
  const calls = integrate.mock.calls.length;
  integrate.mockRestore();
  expect(calls).toBe(0);
  // O canvas interpola em distância, e não pelo índice da amostra.
  Array.from(radii, calculateProfile).forEach((reference, i) => {
    const stops = profiles[i];
    expect(stops.length).toBeLessThanOrEqual(20);
    expect(stops[0]).toEqual(reference[0]);
    expect(stops[stops.length - 1]).toEqual(reference[reference.length - 1]);
    let j = 1;
    for (const { distance, opacity } of reference) {
      while (stops[j].distance < distance) j++;
      const left = stops[j - 1], right = stops[j];
      const ratio = (distance - left.distance) / (right.distance - left.distance);
      const interpolated = left.opacity + (right.opacity - left.opacity) * ratio;
      expect(Math.abs(interpolated - opacity)).toBeLessThanOrEqual(1 / 255 + 1e-10);
    }
  });
});
