import { describe, expect, it } from "vitest";
import { blurredDisc, featherStops } from "../featherProfile";

// Força bruta: a fração de um disco desfocado que chega a um ponto, somando a gaussiana numa grade.
function bruteForce(rho: number, radius: number, sigma: number) {
  const step = sigma / 30;
  let sum = 0;
  for (let x = -radius + step / 2; x < radius; x += step) {
    for (let y = -radius + step / 2; y < radius; y += step) {
      if (x * x + y * y > radius * radius) continue;
      const d2 = (x - rho) ** 2 + y ** 2;
      sum += Math.exp(-d2 / (2 * sigma * sigma)) * step * step;
    }
  }
  return sum / (2 * Math.PI * sigma * sigma);
}

describe("blurredDisc", () => {
  it.each([
    [0, 100, 20],
    [100, 100, 20],
    [130, 100, 20],
    [40, 30, 55],
    [150, 109, 55],
  ])("matches the blurred disc at rho=%d (R=%d, sigma=%d)", (rho, radius, sigma) => {
    expect(blurredDisc(rho, radius, sigma)).toBeCloseTo(bruteForce(rho, radius, sigma), 2);
  });

  it("is half at the edge of a large disc and fades out three sigmas past it", () => {
    expect(blurredDisc(500, 500, 10)).toBeCloseTo(0.5, 2);
    expect(blurredDisc(530, 500, 10)).toBeLessThan(0.002);
  });
});

describe("featherStops", () => {
  it("covers the disc out to three sigmas, decreasing", () => {
    const { radius, stops } = featherStops(100, 20);
    expect(radius).toBe(160);
    expect(stops[0].offset).toBe(0);
    expect(stops[stops.length - 1].offset).toBe(1);
    stops.slice(1).forEach((s, i) => {
      expect(s.offset).toBeGreaterThan(stops[i].offset);
      expect(s.opacity).toBeLessThanOrEqual(stops[i].opacity);
    });
    expect(stops[0].opacity).toBeCloseTo(1, 3);
  });

  it("interpolates the profile to within half a level of 8 bits", () => {
    const { radius, stops } = featherStops(109, 55);
    for (let rho = 0; rho <= radius; rho += 0.5) {
      const t = rho / radius;
      const k = stops.findIndex((s) => s.offset >= t);
      const [a, b] = k <= 0 ? [stops[0], stops[0]] : [stops[k - 1], stops[k]];
      const lerp = a.offset === b.offset ? a.opacity : a.opacity + ((b.opacity - a.opacity) * (t - a.offset)) / (b.offset - a.offset);
      expect(Math.abs(lerp - blurredDisc(rho, 109, 55))).toBeLessThan(0.5 / 255);
    }
  });
});
