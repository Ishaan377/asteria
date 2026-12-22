import { describe, expect, it } from "vitest";
import { EMPTY, record, type SampleEvent } from "./session";
import { nextStep, sampleStart } from "./start";

const passed = { total: 2, right: 2, sure: 2, passed: true };
const after = (...events: SampleEvent[]) => nextStep(events.reduce(record, EMPTY)).href;

describe("carrying on in the sample", () => {
  it("offers slope first", () => expect(sampleStart.href).toBe("/try/rootcause?node=slope"));

  it("walks the loop in order and ends back at the topic they were stuck on", () => {
    const found: SampleEvent[] = [
      { type: "result", nodeId: "slope", result: "gap" }, { type: "result", nodeId: "fractions", result: "gap" },
      { type: "diagnosed", target: "slope", found: { kind: "gap", focus: "fractions", why: [] } },
    ];
    const lesson: SampleEvent = { type: "lesson", nodeId: "fractions", checks: passed }, taught: SampleEvent = { type: "taught", nodeId: "fractions", verdict: "correct" }, flaw: SampleEvent = { type: "flaw", nodeId: "fractions", passed: true };
    expect(after(...found)).toBe("/try/lesson?node=fractions&target=slope");
    expect(after(...found, lesson)).toBe("/try/teachback?node=fractions&target=slope");
    expect(after(...found, lesson, taught)).toBe("/try/flaw?node=fractions&target=slope");
    expect(after(...found, lesson, taught, flaw)).toBe("/try/rootcause?node=slope&step=retest");
    expect(after(...found, lesson, taught, flaw, { type: "result", nodeId: "slope", result: "understood" })).toMatch(/^\/try\/rootcause\?node=/);
  });
});
