import { describe, expect, it } from "vitest";
import { diagnosedLine, flawLine, milestones, taughtLine, type Evidence } from "./milestones";

const none: Evidence = { mixedUp: [], sessions: [], pages: 0, tests: [], reviewStep: 0 };
const won = (e: Partial<Evidence>) => Object.entries(milestones({ ...none, ...e })).filter(([, v]) => v).map(([k]) => k);

describe("milestones", () => {
  it("are all still to come for a new student", () => expect(won({})).toEqual([]));
  it("count a gap only once it is really fixed", () => {
    expect(won({ mixedUp: ["gap", "amber", undefined] })).toEqual([]);
    expect(won({ mixedUp: ["gap", "green"] })).toEqual(["fixed"]);
  });
  // Breaks if the wording of a saved session changes on one side only.
  it("read the lines the app itself saves, and only the good ones", () => {
    const day = (s: string) => `2026-12-22: ${s}`;
    expect(won({ sessions: [day(taughtLine("Slope", "partial")), day(flawLine("Slope", false))] })).toEqual([]);
    expect(won({ sessions: [day(taughtLine("Slope", "correct", ["Limits"]))] })).toEqual(["taught"]);
    expect(won({ sessions: [day(flawLine("Slope", true))] })).toEqual(["caught"]);
  });
  it("close the circle only when the concept that was stuck holds afterwards", () => {
    const dug = diagnosedLine("Slope", "Fractions"), held = diagnosedLine("Slope", null);
    expect(won({ sessions: [held, "Taught back Fractions: partial", dug] })).toEqual(["full"]);
    expect(won({ sessions: [dug, held] })).toEqual([]);
    expect(won({ sessions: [diagnosedLine("Limits", null), dug] })).toEqual([]);
    expect(won({ sessions: [held, diagnosedLine("Slope", "Slope")] })).toEqual([]);
  });
  it("count five different pages, not four", () => {
    expect(won({ pages: 4 })).toEqual([]);
    expect(won({ pages: 5 })).toEqual(["pages"]);
  });
  it("need every topic on a test, and an empty test proves nothing", () => {
    expect(won({ tests: [[], ["green", "amber"]] })).toEqual([]);
    expect(won({ tests: [["green", "green"]] })).toEqual(["ready"]);
  });
  it("need the two-week check to say it was kept", () => {
    expect(won({ reviewStep: 2 })).toEqual([]);
    expect(won({ reviewStep: 3 })).toEqual(["kept"]);
  });
});
