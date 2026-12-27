import { describe, expect, it } from "vitest";
import questions from "@/experiments/double-check/questions.json";
import results from "@/experiments/double-check/results/qwen4-35b-a3b.json";
import wildChecks from "@/experiments/double-check/results/wild-checks.json";
import wild from "@/experiments/double-check/results/wild-questions.json";
import wildTruth from "@/experiments/double-check/results/wild-truth.json";
import { rounds, score, TEST } from "./checker";

describe("the landing page checker", () => {
  it.each(rounds)("$prompt", (round) => {
    // Some prompts appear twice, once with the right answer removed.
    const kind = round.broken ? "real mistake" : "good";
    const question = questions.find((q) => q.prompt === round.prompt && q.kind === kind);
    expect(question?.options).toEqual(round.options);
    expect(round.options).toContain(round.marked);

    const row = results.rows.find((r) => r.prompt === round.prompt && r.kind === kind);
    expect(row?.said).toBe(question?.answer);
    expect(row?.said === "ABCD"[round.options.indexOf(round.marked)]).toBe(!round.broken);
    expect(round.working.length).toBeLessThanOrEqual(130);
    if (round.shortened) {
      expect(round.working).toMatch(/\.$/);
      expect(row?.work.startsWith(round.working + " ")).toBe(true);
    } else {
      expect(round.working).toBe(row?.work);
    }
  });

  it("has five questions, three of them broken", () => {
    expect(rounds.map((r) => r.broken)).toEqual([false, true, true, false, true]);
  });

  it("counts agreements, including before the last question", () => {
    expect(score([])).toBe(0);
    expect(score([false, true, true])).toBe(2);
    expect(score([true, true, true, true, true])).toBe(5);
  });

  // Breaks if the page claims anything the recorded test doesn't show.
  it("quotes the larger test exactly", () => {
    const truth = wildTruth as Record<string, { answer: string }>, said = wildChecks.said as Record<string, { answer: string }[]>;
    const out = (q: { id: string; marked: string }) => said[q.id][0].answer !== q.marked && said[q.id][1]?.answer !== q.marked, wrong = wild.questions.filter((q) => truth[q.id].answer !== q.marked), good = wild.questions.filter((q) => truth[q.id].answer === q.marked);
    expect({ questions: wild.questions.length, broken: wrong.length, thrownOut: wrong.filter(out).length, goodLost: good.filter(out).length }).toEqual(TEST);
  });
});
