import { describe, expect, it } from "vitest";
import { crossing, DRIFT, ease, FINE, GAP, outside, ringGlow, RINGS, shift, SLANT } from "./stars";

describe("the sidebar's stars", () => {
  it("drift along 45 degrees, each row against its neighbours", () => {
    expect(SLANT).toBeCloseTo(-Math.PI / 4);
    expect(shift(0, 1) - shift(0, 0)).toBeCloseTo(DRIFT);
    expect(shift(1, 1) - shift(1, 0)).toBeCloseTo(-DRIFT);
    expect(shift(2, 1) - shift(2, 0)).toBeCloseTo(DRIFT);
  });
  it("light in rings round the cursor: always dimmer than the open tab, then dimmer still, then not at all", () => {
    expect(ringGlow(0)).toBeLessThan(0.7);
    const steps = RINGS.map((r) => ringGlow(r.reach - 0.1));
    expect(steps).toEqual([...steps].sort((a, b) => b - a));
    expect(new Set(steps).size).toBe(3);
    expect(ringGlow(RINGS.at(-1)!.reach + 1)).toBe(0);
  });
  it("find the part of a row that crosses the sidebar, and nothing for a row that misses it", () => {
    const part = crossing(120, 450, 240, 900)!;
    expect(part[0]).toBeLessThan(0);
    expect(part[1]).toBeGreaterThan(0);
    for (const a of part) { const x = 120 + a * Math.cos(SLANT), y = 450 + a * Math.sin(SLANT); expect(x).toBeGreaterThan(-9); expect(x).toBeLessThan(249); expect(y).toBeGreaterThan(-9); expect(y).toBeLessThan(909); }
    expect(crossing(-900, 0, 240, 900)).toBeNull();
    expect(GAP).toBeLessThan(12);
  });
  it("know what is under the open tab", () => {
    const tab = { x: 16, y: 100, w: 212, h: 44 };
    expect(outside(100, 120, tab)).toBeLessThan(0);
    expect(outside(100, 160, tab)).toBeCloseTo(16);
  });
  it("light up quickly and fade slowly", () => {
    expect(ease(0, 1, 0.05, 0.3)).toBeGreaterThan(0.7);
    expect(ease(1, 0, 0.05, 0.3)).toBeGreaterThan(0.8);
  });
});

it("are a third smaller on a phone, with the same gaps between them", () => {
  const width = 9.4, gap = GAP - width, small = width * FINE.grain * FINE.star;
  expect(small / width).toBeCloseTo(0.66, 2);
  expect(GAP * FINE.grain - small).toBeGreaterThan(gap * 0.9);
  expect(GAP * FINE.grain - small).toBeLessThan(gap * 1.6);
});
