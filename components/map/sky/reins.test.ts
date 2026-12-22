import { describe, expect, it } from "vitest";
import { FEEL, Reins, type Vec } from "./reins";

// a - b - c - d in a row, and e on its own.
const points: Vec[] = [{ x: 0, y: 0 }, { x: 200, y: 0 }, { x: 400, y: 0 }, { x: 600, y: 0 }, { x: 0, y: 900 }];
const make = () => new Reins(points, [[0, 1], [1, 2], [2, 3]]);
const to = (p: Vec | null) => points.map((q) => p && { x: p.x - q.x, y: p.y - q.y });
const run = (r: Reins, seconds: number, p: Vec | null, ms = 16, each?: () => void) => {
  let moving = true;
  for (let t = 0; t < seconds * 1000; t += ms) {
    moving = r.step(ms, to(p));
    each?.();
  }
  return moving;
};
const off = (r: Reins, i: number) => Math.hypot(r.bobs[i].x, r.bobs[i].y);

describe("a star on reins", () => {
  it("does nothing while the pointer is away", () => {
    const r = make();
    expect(run(r, 1, { x: 200, y: FEEL.grab + 5 })).toBe(false);
    expect(run(r, 1, null)).toBe(false);
    expect(r.bobs.every((b) => b.x === 0 && b.y === 0)).toBe(true);
  });

  it("strains towards a pointer that comes close, and sits under one right beside it", () => {
    const r = make(), s = make();
    run(r, 1.5, { x: 200, y: 90 });
    expect(r.bobs[1].y).toBeGreaterThan(25);
    expect(r.bobs[1].y).toBeLessThan(FEEL.give);
    run(s, 1.5, { x: 208, y: 6 });
    expect(Math.hypot(s.bobs[1].x - 8, s.bobs[1].y - 6)).toBeLessThan(3);
  });

  it("holds on past where it was caught, then snaps back past its place and comes to rest exactly on it", () => {
    const r = make();
    run(r, 0.6, { x: 200, y: 80 });
    run(r, 0.6, { x: 200, y: 130 });
    expect(r.held).toBe(1);
    const out = r.bobs[1].y, swing: number[] = [];
    run(r, 0.7, { x: 200, y: FEEL.lose + 10 }, 16, () => swing.push(r.bobs[1].y));
    expect(r.held).toBeNull();
    expect(Math.min(...swing)).toBeLessThan(-out * 0.3); // over to the other side
    expect(swing.filter((y, i) => i && Math.sign(y) !== Math.sign(swing[i - 1])).length).toBeGreaterThanOrEqual(3); // and back again
    expect(run(r, 4, null)).toBe(false);
    expect(r.bobs[1]).toMatchObject({ x: 0, y: 0, vx: 0, vy: 0 });
    expect(r.ropes.every((p) => p.bow === 0 && p.strain === 0)).toBe(true);
  });

  it("moves one star at a time, even between two", () => {
    const close: Vec[] = [{ x: 0, y: 0 }, { x: 90, y: 0 }], r = new Reins(close, []);
    for (let i = 0; i < 60; i++) r.step(16, close.map((q) => ({ x: 40 - q.x, y: -q.y })));
    expect(r.held).toBe(0);
    expect(off(r, 0)).toBeGreaterThan(20);
    expect(off(r, 1)).toBe(0);
  });

  it("leaves the stars it is tied to standing until the pull is extreme, and then they barely give", () => {
    const r = make();
    run(r, 1.5, { x: -30, y: 0 });
    expect(off(r, 0)).toBeGreaterThan(15);
    expect(off(r, 1)).toBeLessThan(0.3);
    run(r, 0.4, { x: -80, y: 0 });
    run(r, 1.5, { x: 4 - FEEL.lose, y: 0 });
    expect(r.held).toBe(0);
    expect(off(r, 1)).toBeGreaterThan(1);
    expect(off(r, 1)).toBeLessThanOrEqual(FEEL.tug);
    expect(r.bobs[1].x).toBeLessThan(0); // towards the pull
  });

  it("never moves anything past them, and keeps their other links straight", () => {
    const r = make(); // the pointer throws star a about; b is tied to it, c and d are further on
    for (let i = 0; i < 500; i++) {
      r.step(16, to(i % 90 < 60 ? { x: -60 + 70 * Math.sin(i / 7), y: 70 * Math.cos(i / 5) } : null));
      expect(off(r, 1)).toBeLessThanOrEqual(FEEL.tug + 0.5);
      for (const far of [2, 3, 4]) expect(off(r, far)).toBe(0);
      for (const rope of [r.ropes[1], r.ropes[2]]) {
        expect(rope.bow).toBe(0);
        expect(rope.strain).toBe(0);
      }
    }
  });

  it("pulls its one rope tight and lets the other hang", () => {
    const r = make();
    run(r, 1.5, { x: 270, y: 0 });
    expect(r.ropes[0].strain).toBeGreaterThan(0.2);
    expect(r.ropes[1].strain).toBe(0);
    expect(r.ropes[1].bow).toBeLessThan(-8); // below the line: ropes hang down
    expect(Math.abs(r.ropes[0].bow)).toBeLessThan(2);
  });

  it("lets a pointer that is only rushing past go by", () => {
    const r = make();
    for (let x = -300; x < 900; x += 40) r.step(16, to({ x, y: 10 })); // 2,500 pixels a second
    expect(r.bobs.every((b) => b.x === 0 && b.y === 0)).toBe(true);
  });

  it("moves the same on a slow screen as on a fast one, and never blows up after a stall", () => {
    const [fast, slow] = [make(), make()];
    run(fast, 0.48, { x: 240, y: 60 }, 8);
    run(slow, 0.48, { x: 240, y: 60 }, 32);
    expect(slow.bobs[1].x).toBeCloseTo(fast.bobs[1].x, 0);
    expect(slow.bobs[1].y).toBeCloseTo(fast.bobs[1].y, 0);
    const r = make();
    for (let i = 0; i < 400; i++) {
      r.step(i % 7 ? 16 : 900, to(i % 40 < 20 ? { x: 200 + 90 * Math.sin(i / 3), y: 80 * Math.cos(i / 4) } : null));
      for (const b of r.bobs) expect(Math.hypot(b.x, b.y)).toBeLessThan(FEEL.give * 1.6);
      for (const p of r.ropes) expect(Math.abs(p.bow)).toBeLessThanOrEqual(FEEL.slack);
    }
  });

  it("feels the same size at any zoom", () => {
    const far = make();
    far.step(16, to({ x: 200, y: 150 }), 2); // 75 pixels away on screen
    expect(far.held).toBe(1);
  });
});
