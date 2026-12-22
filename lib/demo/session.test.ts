import { describe, expect, it } from "vitest";
import { nextStepAfter } from "@/lib/flow";
import { travelRoute } from "@/lib/graph/route";
import { outcome, recordAnswer, startRun, nextStep, type Confidence } from "@/lib/rootcause/engine";
import { demoGraph } from "./calculus";
import { EMPTY, proven, readSession, record, type SampleSession } from "./session";

const passed = { total: 2, right: 2, sure: 2, passed: true }, failed = { total: 2, right: 1, sure: 0, passed: false };

/** Runs a diagnosis from the sample map with answers chosen per concept, recording what it concludes. */
function diagnose(s: SampleSession, target: string, right: (id: string) => boolean, confidence: Confidence = "sure") {
  let run = startRun(demoGraph, target, { knownGreen: new Set(proven(s)) });
  for (let step = nextStep(run); step; step = nextStep(run)) {
    const next = recordAnswer(run, demoGraph, step.nodeId, { grade: right(step.nodeId) ? "correct" : "wrong", confidence, repeatMisconception: false });
    if (next.results[step.nodeId]) s = record(s, { type: "result", nodeId: step.nodeId, result: next.results[step.nodeId] });
    run = next;
  }
  const o = outcome(run, demoGraph);
  return { s, run, o };
}

describe("the sample's learning loop", () => {
  it("slope → fractions → lesson → teach back → flaw → slope again, all from answers", () => {
    const first = diagnose(EMPTY, "slope", (id) => id !== "slope" && id !== "fractions");
    expect(first.o).toEqual({ kind: "gap", nodeId: "fractions" });
    expect(first.s.mastery).toMatchObject({ slope: "gap", fractions: "gap" });
    expect(travelRoute(demoGraph, "slope", "fractions")).toEqual({ kind: "back", ids: ["slope", "fractions"] });

    let s = record(first.s, { type: "diagnosed", target: "slope", found: { kind: "gap", focus: "fractions", why: [] } });
    s = record(s, { type: "lesson", nodeId: "fractions", checks: passed });
    expect(s.mastery.fractions).toBe("amber");
    s = record(s, { type: "taught", nodeId: "fractions", verdict: "correct" });
    s = record(s, { type: "flaw", nodeId: "fractions", passed: true });
    expect(s.mastery.fractions).toBe("green");
    expect(nextStepAfter({ kind: "flaw", nodeId: "fractions", passed: true, target: "slope" })).toEqual({ feature: "retest", nodeId: "slope", fixed: "fractions" });
    expect(travelRoute(demoGraph, "fractions", "slope").kind).toBe("forward");

    expect(s.mastery.slope).toBe("gap"); // not fixed until it is answered again
    const again = diagnose(s, "slope", () => true);
    expect(again.run.order).toEqual(["slope"]);
    expect(again.s.mastery.slope).toBe("green");
  });

  it("different answers lead to a different diagnosis", () => {
    const at = (gap: string[]) => diagnose(EMPTY, "slope", (id) => !gap.includes(id)).o;
    expect(at(["slope", "algebra"])).toEqual({ kind: "gap", nodeId: "algebra" });
    expect(at(["slope", "graphs"])).toEqual({ kind: "gap", nodeId: "graphs" });
    expect(at(["slope", "graphs", "functions"])).toEqual({ kind: "gap", nodeId: "functions" });
    expect(at(["slope"])).toEqual({ kind: "gap", nodeId: "slope" });
    expect(at([])).toEqual({ kind: "clear" });
    expect(diagnose(EMPTY, "slope", () => true, "unsure").o).toEqual({ kind: "unsure", nodeIds: ["slope"] });
  });

  it("failing a step never raises a concept, and a lesson never lowers one", () => {
    const gap = record(EMPTY, { type: "result", nodeId: "fractions", result: "gap" });
    expect(record(gap, { type: "lesson", nodeId: "fractions", checks: failed }).mastery.fractions).toBe("gap");
    const green = record(EMPTY, { type: "result", nodeId: "fractions", result: "understood" });
    expect(record(green, { type: "lesson", nodeId: "fractions", checks: passed }).mastery.fractions).toBe("green");
    expect(record(green, { type: "flaw", nodeId: "fractions", passed: false }).mastery.fractions).toBe("amber");
    expect(record(green, { type: "taught", nodeId: "fractions", verdict: "wrong" }).mastery.fractions).toBe("gap");
  });

  it("counts repeats, because the sample's questions repeat", () => {
    let s = record(EMPTY, { type: "lesson", nodeId: "slope", checks: failed });
    s = record(s, { type: "lesson", nodeId: "slope", checks: passed });
    s = record(record(s, { type: "retested", target: "slope" }), { type: "retested", target: "slope" });
    expect(s.lessons.slope).toEqual({ checks: passed, times: 2 });
    expect(s.retests.slope).toBe(2);
    expect(record(s, { type: "reset" })).toEqual(EMPTY);
  });
});

describe("reading a saved session", () => {
  it("round-trips, and drops anything it doesn't recognise", () => {
    let s = record(EMPTY, { type: "result", nodeId: "slope", result: "gap" });
    s = record(s, { type: "diagnosed", target: "slope", found: { kind: "gap", focus: "slope", why: ["x"] } });
    s = record(s, { type: "lesson", nodeId: "slope", checks: passed });
    expect(readSession(JSON.stringify(s), demoGraph)).toEqual(s);
    expect(readSession(null, demoGraph)).toEqual(EMPTY);
    expect(readSession("{oops", demoGraph)).toEqual(EMPTY);
    expect(readSession(JSON.stringify({ v: 2 }), demoGraph)).toEqual(EMPTY);
    expect(readSession(JSON.stringify({ v: 1, mastery: { slope: "gold", nope: "green", fractions: "green" }, target: "nope", found: { kind: "gap", focus: "nope", why: [] }, lessons: { slope: 3 } }), demoGraph)).toEqual({ ...EMPTY, mastery: { fractions: "green" } });
  });
});
