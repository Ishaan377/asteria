import { describe, expect, it } from "vitest";
import { pullTo, settled, type Pulled } from "./spring";

const run = (from: Pulled, goal: number, pull: number, seconds: number, fps: number) => {
  let p = from;
  const seen = [p.at];
  for (let i = 0; i < Math.round(seconds * fps); i++) { p = pullTo(p, goal, pull, 1 / fps); seen.push(p.at); }
  return { p, seen };
};

describe("pullTo", () => {
  it("arrives and stays, without ever passing the goal", () => {
    const { p, seen } = run({ at: 0, v: 0 }, 300, 9, 1.4, 60);
    expect(settled(p, 300)).toBe(true);
    expect(Math.max(...seen)).toBeLessThanOrEqual(300);
  });
  // Breaks if the light moves differently on a slow laptop than on a fast one.
  it("follows the same path at any frame rate", () => {
    expect(run({ at: 0, v: 0 }, 300, 9, 0.25, 20).p.at).toBeCloseTo(run({ at: 0, v: 0 }, 300, 9, 0.25, 120).p.at, 6);
  });
  it("turns round smoothly when the goal changes half-way", () => {
    const half = run({ at: 0, v: 0 }, 300, 9, 0.12, 60).p, next = pullTo(half, 0, 3, 1 / 60);
    expect(half.v).toBeGreaterThan(200);
    expect(next.at).toBeGreaterThan(half.at); // It is still carried the way it was going.
    expect(settled(run(half, 0, 3, 4, 60).p, 0)).toBe(true);
  });
});
