import { describe, expect, it } from "vitest";
import { spreadLevel } from "./layout";

describe("spreadLevel", () => {
  // Breaks if two concepts on one level can still sit on top of each other.
  it("pushes neighbours apart to at least the gap, keeping their order and centre", () => {
    const xs = [0, 10, 12, 50];
    const out = spreadLevel(xs, 40);
    const sorted = [...out].sort((a, b) => a - b);
    for (let i = 1; i < sorted.length; i++) expect(sorted[i] - sorted[i - 1]).toBeGreaterThanOrEqual(40 - 1e-9);
    expect(out.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0]).map((p) => p[1])).toEqual([0, 1, 2, 3]);
    const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;
    expect(mean(out)).toBeCloseTo(mean(xs), 9);
  });

  it("leaves a level that already has room untouched", () => {
    expect(spreadLevel([-100, 0, 100], 40)).toEqual([-100, 0, 100]);
  });
});
