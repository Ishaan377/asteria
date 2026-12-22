import { describe, expect, it } from "vitest";
import { demoGraph } from "./calculus";
import { demoFlaws, gradeSample, sampleRound } from "./flaws";

describe("the sample's find-the-flaw rounds", () => {
  const ids = demoGraph.nodes.map((n) => n.id);

  it("covers every concept with four steps and one planted mistake", () => {
    expect(Object.keys(demoFlaws).sort()).toEqual([...ids].sort());
    for (const id of ids) {
      const r = sampleRound(id);
      expect(r.steps.length, id).toBe(4);
      expect(r.flawCount, id).toBe(1);
    }
  });

  it("doesn't tell the student which step is wrong before they answer", () => {
    for (const id of ids) expect(JSON.stringify(sampleRound(id))).not.toMatch(/misconception|fix/i);
  });

  it("can't be passed by always tapping the same step", () => {
    for (const n of [1, 2, 3, 4]) expect(ids.filter((id) => gradeSample(id, [`s${n}`]).passed).length).toBeLessThanOrEqual(ids.length / 2);
  });

  it("passes only for exactly the planted mistake", () => {
    for (const id of ids) {
      const [flaw] = gradeSample(id, []).fixes.map((f) => f.id);
      expect(gradeSample(id, [flaw]).passed, id).toBe(true);
      expect(gradeSample(id, []).passed, id).toBe(false);
      expect(gradeSample(id, ["s1", "s2", "s3", "s4"]).passed, id).toBe(false);
    }
  });
});
