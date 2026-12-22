import { describe, expect, it } from "vitest";
import { glide, type Glide } from "./glide";

const play = (to: (t: number) => number, seconds: number, ms = 16, from: Glide = { at: 0, speed: 0 }) => {
  const path = [from];
  for (let t = 0; t < seconds * 1000; t += ms) path.push(glide(path.at(-1)!, to(t), ms));
  return path;
};

describe("glide", () => {
  it("turns the clicks of a wheel into one even movement", () => {
    const path = play((t) => Math.floor(t / 160) * 0.02, 3), moves = path.slice(1).map((g, i) => g.at - path[i].at).slice(60);
    expect(Math.min(...moves)).toBeGreaterThan(0); // never stops between clicks
    expect(Math.max(...moves)).toBeLessThan(0.02 / 5); // never jumps a whole click
  });
  it("arrives exactly, without going past", () => {
    const path = play(() => 0.1, 2);
    expect(Math.max(...path.map((g) => g.at))).toBeLessThanOrEqual(0.1005);
    expect(path.at(-1)).toEqual({ at: 0.1, speed: 0 });
  });
  it("plays every part even when the page is flung to the end", () => {
    const path = play(() => 1, 5), inPart = (n: number) => path.filter((g) => Math.min(4, Math.floor(g.at * 5)) === n && g.at < 1).length * 16;
    for (let n = 0; n < 5; n++) expect(inPart(n)).toBeGreaterThan(450);
    expect(path.at(-1)!.at).toBe(1);
  });
  it("carries on after a stall instead of jumping to catch up", () => {
    const moving = play((t) => t / 10000, 1).at(-1)!, usual = glide(moving, 0.12, 16).at - moving.at;
    expect(glide(moving, 0.12, 400).at - moving.at).toBeLessThan(usual * 2.5);
  });
  it("moves alike on slow and fast screens, and backwards", () => {
    expect(play(() => 0.5, 0.96, 32).at(-1)!.at).toBeCloseTo(play(() => 0.5, 0.96, 8).at(-1)!.at, 2);
    expect(play(() => 0.2, 4, 16, { at: 0.8, speed: 0 }).at(-1)!.at).toBe(0.2);
  });
});
