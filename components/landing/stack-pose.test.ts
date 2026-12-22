import { describe, expect, it } from "vitest";
import { PARTS, pose, STILL } from "./stack-pose";

describe("the exploded topic", () => {
  it("starts and ends closed, and ends with every layer mended", () => {
    const a = pose(0, 90), b = pose(1, 90);
    expect(a.open).toBe(0);
    expect(b.open).toBe(0);
    expect(a.layers.every((l) => l.lit === 0 && l.missing === 0 && l.lean === 0)).toBe(true);
    expect(b.layers.every((l) => l.lit === 1 && l.missing === 0 && l.lean === 0)).toBe(true);
  });
  it("shows only the bottom layer missing, with everything above leaning more the higher it is", () => {
    const { open, layers } = pose(STILL, 90);
    expect(open).toBe(1);
    expect(layers[0].missing).toBe(1);
    expect(layers.slice(1).every((l) => l.missing === 0)).toBe(true);
    for (let i = 1; i < layers.length; i++) expect(layers[i].lean).toBeGreaterThan(layers[i - 1].lean);
  });
  it("gives every part something to watch", () => {
    // How much the picture changes in each fifth of the scroll. The first is the calm before it opens.
    const change = (a: number, b: number) => pose(a, 90).layers.reduce((n, l, i) => n + Math.abs(l.z - pose(b, 90).layers[i].z) / 90 + Math.abs(l.lit - pose(b, 90).layers[i].lit) + Math.abs(l.lean - pose(b, 90).layers[i].lean) * 10 + Math.abs(l.missing - pose(b, 90).layers[i].missing), 0);
    for (let part = 1; part < PARTS; part++) expect(change(part / PARTS + 0.005, (part + 1) / PARTS - 0.005), `part ${part + 1}`).toBeGreaterThan(1.5);
  });
  it("mends from the bottom up, and never lets two layers cross", () => {
    for (let at = 0; at <= 1; at += 0.02) {
      const { layers } = pose(at, 90);
      for (let i = 1; i < layers.length; i++) {
        expect(layers[i].z).toBeGreaterThan(layers[i - 1].z);
        expect(layers[i].lit).toBeLessThanOrEqual(layers[i - 1].lit);
      }
    }
  });
});
