import { describe, expect, it } from "vitest";
import { nextStep, recordAnswer, startRun } from "@/lib/rootcause/engine";
import { demoGraph } from "./calculus";
import { gradeSample, sampleRound } from "./flaws";
import { classmateReport, classmateTurn } from "./classmate";
import { FLAWED, PICKS, RIGHT, WRONG } from "./guide";
import { retestDiagnostic, sampleDiagnostic, sampleLesson } from "./try";

const pickOf = (q: { prompt: string; options: { text: string; correct: boolean }[] }) => q.options.find((o) => o.text === PICKS.find((p) => p.prompt === q.prompt)?.pick);

describe("the guided run", () => {
  // Breaks if a question is reworded and the guide would ring nothing, or lead a judge to "no gap found".
  it("leads from slope one step down to fractions, and finds the others are fine", () => {
    let run = startRun(demoGraph, "slope");
    const asked: string[] = [];
    for (let step = nextStep(run); step && !run.done; step = nextStep(run)) {
      const q = sampleDiagnostic(step.nodeId)[step.followUp ? "followUp" : "main"], picked = pickOf(q);
      expect(picked, q.prompt).toBeDefined();
      asked.push(step.nodeId);
      run = recordAnswer(run, demoGraph, step.nodeId, { grade: picked!.correct ? "correct" : "wrong", confidence: "sure", repeatMisconception: false });
    }
    expect(asked).toEqual(["slope", "slope", "fractions", "fractions", "graphs", "algebra"]);
    expect(run.root).toBe("fractions");
  });
  it("gets every check after the lesson right, and the retest", () => {
    for (const q of [...sampleLesson("fractions").check, retestDiagnostic("slope").main]) expect(pickOf(q)?.correct, q.prompt).toBe(true);
  });
  it("loses Aster first, wins him back, and catches the planted mistake", () => {
    const wrong = { role: "student" as const, text: WRONG }, right = { role: "student" as const, text: RIGHT }, ask = classmateTurn("fractions", [wrong]);
    expect(classmateReport("fractions", [wrong]).verdict).not.toBe("correct");
    expect(classmateReport("fractions", [wrong, { role: "classmate", text: ask.reply ?? "" }, right]).verdict).toBe("correct");
    expect(sampleRound("fractions").steps.some((s) => s.id === FLAWED)).toBe(true);
    expect(gradeSample("fractions", [FLAWED]).passed).toBe(true);
  });
});
