import { describe, expect, it } from "vitest";
import { z } from "zod";
import { setMaths } from "@/lib/maths";
import { DiagnosticSchema, FlawSchema } from "./schemas";
import { mixUp, tidyTag, workedSteps } from "./wording";

// The left-hand sides are what the live model really wrote on 22 December 2026.
describe("mix-ups are written to the student, not about them", () => {
  it.each([
    ["The student incorrectly assumes the relationship involves subtraction.", "Incorrectly assumes the relationship involves subtraction."],
    ["The student is applying the parallel circuit rule.", "Applying the parallel circuit rule."],
    ["The student is incorrectly adding the battery voltage.", "Incorrectly adding the battery voltage."],
    ["The student believes the formula is I = V * R instead of I = V / R.", "Believes the formula is I = V × R instead of I = V / R."],
    ["Multiplying them does not give the current.", "Multiplying them does not give the current."],
    ["Divides the run by the rise.", "Divides the run by the rise."],
    ["", ""],
  ])("%s", (from, to) => expect(mixUp(from)).toBe(to));

  it("in every answer the AI gives, without changing the format it is asked for", () => {
    const option = (text: string, correct: boolean) => ({ text, correct, misconceptionTag: "t", misconception: correct ? "" : "The student ignores the sign." });
    const q = { prompt: "What is 3^2 x 2?", explanation: "3^2 = 9.", options: [option("18", true), option("12", false), option("36", false)] };
    const out = DiagnosticSchema.parse({ main: q, followUp: { ...q, prompt: "And 2 * 3?" } });
    expect(out.main.options[1].misconception).toBe("Ignores the sign.");
    expect([out.main.explanation, out.followUp.prompt]).toEqual(["3² = 9.", "And 2 × 3?"]);
    expect(() => z.toJSONSchema(DiagnosticSchema, { target: "draft-7" })).not.toThrow();
    expect(() => z.toJSONSchema(FlawSchema, { target: "draft-7" })).not.toThrow();
  });
});

describe("setMaths", () => {
  it.each([
    ["V = I x R", "V = I × R"], ["Rearrange to I = V * R", "Rearrange to I = V × R"], ["3 x 4 = 12", "3 × 4 = 12"], ["2*(3 + 4)", "2 × (3 + 4)"],
    ["3x^2 + sqrt(9)", "3x² + √9"], ["sqrt(x + 1)", "√(x + 1)"], ["10^-3 m", "10⁻³ m"], ["x^(n-1)", "xⁿ⁻¹"], ["2^10", "2¹⁰"],
  ])("%s", (from, to) => expect(setMaths(from)).toBe(to));
  // Breaks if a letter x in a sentence or an equation is turned into a times sign.
  it.each(["Solve for x in the equation", "x = 3 and y = 4", "2x + 1", "e^(kt)", "Find x when 3x = 12", "the x and y axes", "A plant cell x-ray"])("leaves alone: %s", (s) => expect(setMaths(s)).toBe(s));
});

describe("workedSteps", () => {
  it("splits steps that came in one paragraph, and keeps the problem apart", () => {
    expect(workedSteps("Problem: Find the resistance with a 12 V battery and a 4 A current. Step 1: Identify the formula V = I × R. Step 2: Rearrange, R = V / I. Step 3: R = 12 / 4 = 3 ohms.")).toEqual({
      problem: "Find the resistance with a 12 V battery and a 4 A current.",
      steps: ["Identify the formula V = I × R.", "Rearrange, R = V / I.", "R = 12 / 4 = 3 ohms."],
    });
  });
  it("reads one step a line, numbered or not, without eating a number that belongs to the step", () => {
    expect(workedSteps("Step 1: Side A is dilute.\nStep 2: Water moves to B.")).toEqual({ problem: null, steps: ["Side A is dilute.", "Water moves to B."] });
    expect(workedSteps("1. Rise = 6\n2) Run = 8\n12.5 / 2 = 6.25")).toEqual({ problem: null, steps: ["Rise = 6", "Run = 8", "12.5 / 2 = 6.25"] });
  });
});

describe("tidyTag", () => {
  // Breaks if the same mix-up gets a new name each time, and Memory stops noticing that it keeps coming back.
  it("gives every tag one shape, ending on a whole word", () => {
    expect(tidyTag("run-over-rise")).toBe("run-over-rise");
    expect(tidyTag(" Adds the denominators, too ")).toBe("adds-the-denominators-too");
    expect(tidyTag("Thinks travelling west sets the clock aq")).toBe("thinks-travelling-west-sets-the-clock");
    expect(tidyTag("")).toBe("");
  });
});
