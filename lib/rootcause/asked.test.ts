import { describe, expect, it } from "vitest";
import { askedBefore, newQuestions, noted, readAsked, roundKey } from "./asked";

const q = (prompt: string, right = "steeper") => ({ prompt, explanation: "Rise over run.", options: [right, "8.5", "4.5", "never"].map((text, i) => ({ text, correct: i === 0, misconceptionTag: i ? "slip" : "", misconception: i ? "Mixes it up." : "" })) });
const SLOPE = "What is the slope of the line through (2, 3) and (6, 11)?", LINE = "A line passes through (3, 5) and (7, 13). What is its slope?", RAMP = "A ramp rises 3 m over 12 m. How steep is it?", HILL = "A path climbs 40 m in 200 m. What is its slope?";

describe("a retest", () => {
  // Breaks if it can ask the very question that found the gap, as it did in a trial with the real AI.
  it("refuses a question the student has already answered, however it is spaced", () => {
    const schema = newQuestions([SLOPE, LINE]);
    expect(schema.safeParse({ main: q("What is the slope of the line through (2,3) and (6,11)?"), followUp: q(RAMP) }).success).toBe(false);
    expect(schema.safeParse({ main: q(RAMP), followUp: q(LINE) }).success).toBe(false);
    expect(schema.safeParse({ main: q(RAMP), followUp: q(HILL) }).success).toBe(true);
    expect(newQuestions([]).safeParse({ main: q(SLOPE), followUp: q(LINE) }).success).toBe(true);
  });
  it("refuses the same numbers in other words, and leaves a shared single number alone", () => {
    const schema = newQuestions([SLOPE, "What does a slope of 0 look like?"]);
    expect(schema.safeParse({ main: q("A straight line passes through the points (2, 3) and (6, 11). Find its slope."), followUp: q(RAMP) }).success).toBe(false);
    expect(schema.safeParse({ main: q("Which line has a slope of 0?"), followUp: q(RAMP) }).success).toBe(true);
  });
  // Breaks if a student can pass a retest by noticing that the answer is always 2, which is what the real AI wrote at first.
  it("asks for an answer the student has not had yet", () => {
    const schema = newQuestions([noted(q(SLOPE, "2"))]);
    expect(schema.safeParse({ main: q(RAMP, "2"), followUp: q(HILL, "1/5") }).success).toBe(false);
    expect(schema.safeParse({ main: q(RAMP, "1/4"), followUp: q(HILL, "1/4") }).success).toBe(false);
    expect(schema.safeParse({ main: q(RAMP, "1/4"), followUp: q(HILL, "1/5") }).success).toBe(true);
    expect(schema.safeParse({ main: q(SLOPE, "3"), followUp: q(HILL, "1/5") }).success).toBe(false);
  });
  it("lets a reload show the questions of the round it is in", () => {
    const asked = { [roundKey("slope", 0)]: [SLOPE, LINE], [roundKey("slope", 1)]: [RAMP, HILL] };
    expect(askedBefore(asked, roundKey("slope", 1))).toEqual([SLOPE, LINE]);
    expect(askedBefore(asked, roundKey("slope", 0))).toEqual([RAMP, HILL]);
    // Breaks if a question about slope can come up again as one about graphs, because both are on the same page of notes.
    expect(askedBefore(asked, roundKey("graphs", 0))).toEqual([SLOPE, LINE, RAMP, HILL]);
    expect(askedBefore({}, roundKey("slope", 0))).toEqual([]);
  });
  it("shrugs off anything unreadable", () => {
    for (const x of [undefined, null, "junk", 4, ["a"]]) expect(readAsked(x)).toEqual({});
    expect(readAsked({ "0": [SLOPE], "1": "junk", "2": [4] })).toEqual({ "0": [SLOPE] });
  });
});
