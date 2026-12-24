import { describe, expect, it } from "vitest";
import { curve, FALL, HEADS, launch, pixelFor, quiet, SHADES, STORM, storm, trail, turn } from "./meteor-rules";

/** The same "random" numbers every time. */
const seeded = (n: number) => () => { n = (n + 0x6d2b79f5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** The plain pane of a laptop (beside the sidebar) and of a phone, in drawn pixels, with the size of one. */
const LAPTOP = { w: 598, h: 450, px: pixelFor(1440, 1) }, PHONE = { w: Math.ceil(390 / pixelFor(390, 3)), h: Math.ceil(844 / pixelFor(390, 3)), px: pixelFor(390, 3) };
const many = (n: number, { w, h }: { w: number; h: number }) => { const r = seeded(7); let last = -1; return Array.from({ length: n }, () => { const m = launch(w, h, r, last); last = m.shade; return m; }); };

describe("meteors", () => {
  it("come in over the top or the right edge, and leave with their whole tail", () => {
    for (const pane of [LAPTOP, PHONE]) for (const m of many(300, pane)) {
      expect(m.x === pane.w || m.y === 0).toBe(true);
      expect(m.x).toBeGreaterThan(pane.w * 0.3);
      expect(m.path).toBeGreaterThan(Math.min(m.x, (pane.h - m.y) / FALL) + m.tail);
    }
  });
  it("fall at a gentle slant, clearly less steep than 45 degrees", () => {
    const angle = (Math.atan(FALL) * 180) / Math.PI;
    expect(angle).toBeGreaterThan(30);
    expect(angle).toBeLessThan(38);
  });
  // Breaks if they drift past like snow again.
  it("are fast, each at its own speed, and gone in about a second", () => {
    for (const pane of [LAPTOP, PHONE]) {
      const all = many(300, pane), speeds = all.map((m) => m.path / m.seconds);
      expect(Math.max(...all.map((m) => m.seconds))).toBeLessThan(2);
      expect(Math.max(...speeds) / Math.min(...speeds)).toBeGreaterThan(1.7);
    }
  });
  it("speed up all the way", () => {
    for (const m of many(50, LAPTOP)) {
      const [x1, y1, x2, y2] = curve(m), bend = (t: number, a: number, b: number) => 3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t ** 2 * b + t ** 3;
      // Time runs evenly along this curve, so a tenth of the way along it is a tenth of the flight.
      for (const t of [0.1, 0.5, 0.9]) expect(bend(t, x1, x2)).toBeCloseTo(t);
      const at = Array.from({ length: 11 }, (_, i) => m.path * bend(i / 10, y1, y2)), steps = at.slice(1).map((x, i) => x - at[i]);
      expect(at[0]).toBe(0);
      expect(at[10]).toBeCloseTo(m.path);
      for (let i = 1; i < steps.length; i++) expect(steps[i]).toBeGreaterThan(steps[i - 1]);
      expect(steps[9] / steps[0]).toBeGreaterThan(3);
    }
  });
  it("have a head of two pixels at most, smaller on a phone, and always a whole number of the screen's dots", () => {
    for (const h of HEADS) for (const [x, y] of h) expect(Math.max(x, y)).toBeLessThan(2);
    for (const dpr of [1, 1.25, 1.5, 2, 2.625, 3]) {
      expect(pixelFor(390, dpr) * dpr).toBeCloseTo(Math.round(pixelFor(390, dpr) * dpr));
      expect(pixelFor(1440, dpr) * 2).toBeLessThan(5);
      if (dpr >= 2) expect(pixelFor(390, dpr)).toBeLessThan(pixelFor(1440, dpr));
    }
  });
  it("have a long tail that follows the width of the screen", () => {
    const length = (pane: typeof LAPTOP) => { const t = many(300, pane).map((m) => m.tail * Math.hypot(1, FALL) * pane.px); return [Math.min(...t), Math.max(...t)]; };
    const [a, b] = length(LAPTOP), [c, d] = length(PHONE);
    expect(a).toBeGreaterThan(390);
    expect(b).toBeLessThan(730);
    expect(c).toBeGreaterThan(125);
    expect(d).toBeLessThan(240);
  });
  it("have a tail that only ever gets fainter, and breaks up at the end", () => {
    const m = many(1, LAPTOP)[0], line = Array.from({ length: m.tail }, (_, i) => trail(m, i)), lit = line.filter(Boolean);
    expect(lit).toEqual([...lit].sort((a, b) => b - a));
    expect(line.slice(0, Math.floor(m.tail * 0.55)).every(Boolean)).toBe(true);
    expect(line.slice(Math.ceil(m.tail * 0.8)).some((x) => !x)).toBe(true);
    expect(trail(m, m.tail)).toBe(0);
  });
  it("use every shade of the palette's blue, and never the same one twice running", () => {
    const shades = many(300, LAPTOP).map((m) => m.shade);
    expect(new Set(shades).size).toBe(SHADES.length);
    expect(shades.some((s, i) => i && s === shades[i - 1])).toBe(false);
  });
  it("come one at a time, every 45 to 60 seconds, and a storm about every half hour", () => {
    const r = seeded(3), waits = Array.from({ length: 4000 }, () => quiet(r));
    expect(Math.min(...waits)).toBeGreaterThanOrEqual(45);
    expect(Math.max(...waits)).toBeLessThanOrEqual(60);
    // A long, long evening of studying: how much of it lies between two storms?
    let seconds = 0, storms = 0;
    for (let i = 0; i < 60000; i++) {
      seconds += quiet(r);
      const n = turn(LAPTOP.w, LAPTOP.h, r).length;
      if (n > 1) storms++;
      else expect(n).toBe(1);
    }
    expect(seconds / storms / 60).toBeGreaterThan(27);
    expect(seconds / storms / 60).toBeLessThan(33);
    expect(STORM).toBeLessThan(0.05);
  });
  it("storm all over the pane within a few seconds, more of them on a larger screen", () => {
    const big = storm(LAPTOP.w, LAPTOP.h, seeded(5)), small = storm(PHONE.w, PHONE.h, seeded(5));
    expect(big.length).toBeGreaterThan(38);
    expect(small.length).toBeGreaterThan(22);
    expect(big.length).toBeGreaterThan(small.length);
    expect(storm(4000, 2000, seeded(5)).length).toBeLessThan(50);
    expect(Math.max(...big.map((m) => m.wait))).toBeLessThan(3.1);
    expect(big.some((m) => m.y > 0) && big.some((m) => m.y === 0)).toBe(true);
  });
});
