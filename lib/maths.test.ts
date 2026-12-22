import { describe, expect, it } from "vitest";
import { demoLessons } from "./demo/lessons";
import { demoQuestions } from "./demo/questions";
import { exampleFigure, figureFor, looksMath, readFraction, readLine, readNumber, splitFractions } from "./maths";

describe("looksMath", () => {
  it("knows maths from dates, scores and hours", () => {
    for (const t of ["Simplify 6/8.", "What is the slope of the line?", "Ravi ate 3/5 of a pizza.", "x = (y − 6)/3", "Rise = 8 − 2 = 6"]) expect(looksMath(t), t).toBe(true);
    for (const t of ["How did airport security change after 9/11?", "The shop is open 24/7.", "Read pages 3/4 tonight", "Which organelle makes ATP?"]) expect(looksMath(t), t).toBe(false);
  });
});

describe("splitFractions", () => {
  it("finds plain, bracketed and calculus fractions and keeps the words around them", () => {
    expect(splitFractions("6/8 = 3/4.")).toEqual([{ n: "6", d: "8" }, " = ", { n: "3", d: "4" }, "."]);
    expect(splitFractions("x = (y − 6)/3")).toEqual(["x = ", { n: "y − 6", d: "3" }]);
    expect(splitFractions("(16 − 1)/(4 − 1) = 5")).toEqual([{ n: "16 − 1", d: "4 − 1" }, " = 5"]);
    expect(splitFractions("so dA/dt = 2πr × dr/dt")).toEqual(["so ", { n: "dA", d: "dt" }, " = 2πr × ", { n: "dr", d: "dt" }]);
    expect(splitFractions("l = P/2 − w")).toEqual(["l = ", { n: "P", d: "2" }, " − w"]);
  });
  it("leaves units, dates and words alone", () => {
    for (const t of ["8 m/s", "60 km/h", "1/2/2026", "and/or", "4.10", "a/b and b/a"]) expect(splitFractions(t), t).toEqual([t]);
  });
  it("never loses or changes a character", () => {
    const back = (t: string) => splitFractions(t).map((p) => (typeof p === "string" ? p : `${p.n}/${p.d}`)).join("");
    const strip = (t: string) => t.replace(/[() ]/g, "");
    for (const l of Object.values(demoLessons)) for (const t of [l.keyIdea, l.explanation, l.workedExample]) expect(strip(back(t))).toBe(strip(t));
  });
});

describe("reading numbers", () => {
  it("reads fractions and signed numbers, and nothing else", () => {
    expect(readFraction("3/8")).toEqual({ n: 3, d: 8 });
    expect(readFraction("3/0")).toBeNull();
    expect(readFraction("about 3/8")).toBeNull();
    expect(readNumber("−3")).toBe(-3);
    expect(readNumber("4/3")).toBeCloseTo(4 / 3);
    expect(readNumber("1/0")).toBeNull();
    expect(readNumber("x = 6")).toBeNull();
  });
});

describe("figureFor", () => {
  const { slope, fractions, algebra } = demoQuestions;
  it("draws the line a slope question describes, with the student's own steepness beside it", () => {
    expect(figureFor(slope.main, "4/3")).toEqual({ kind: "line", a: { x: 1, y: 2 }, b: { x: 9, y: 8 }, pick: 4 / 3 });
    expect(figureFor(slope.main, "3/4")).toMatchObject({ kind: "line", pick: null });
  });
  it("draws a fraction, the right answer and the wrong pick as lengths", () => {
    expect(figureFor(fractions.main, "3/8")).toEqual({ kind: "bars", given: { n: 6, d: 8 }, right: { n: 3, d: 4 }, pick: { n: 3, d: 8 } });
  });
  it("stays away when the numbers don't agree, don't fit or aren't there", () => {
    expect(figureFor(algebra.main, "x = y/3 − 6")).toBeNull();
    expect(figureFor({ prompt: "Find the slope of the line through (1, 2) and (9, 8).", options: [{ text: "2", correct: true }] })).toBeNull();
    expect(figureFor({ prompt: "Simplify 60/80.", options: [{ text: "3/4", correct: true }] })).toBeNull();
    expect(readLine("Find the slope from (1, 1) to (1, 5)")).toBeNull();
    expect(readLine("The points (1, 1) and (4, 5) are towns.")).toBeNull();
  });
});

describe("exampleFigure", () => {
  it("finds what a lesson's worked example lets a reader play with", () => {
    expect(exampleFigure(demoLessons.slope.workedExample)).toEqual({ kind: "line", a: { x: 2, y: 1 }, b: { x: 6, y: 9 } });
    expect(exampleFigure(demoLessons.fractions.workedExample)).toEqual({ kind: "bars", n: 12, d: 18, by: 6 });
    expect(exampleFigure(demoLessons.functions.workedExample)).toBeNull();
  });
});
