import { expect, it } from "vitest";
import { questions, summary } from "./run.mjs";

it("has a true answer for every question that fits its options, and never the same option twice", () => {
  for (const q of questions) {
    expect(new Set(q.options).size, q.prompt).toBe(q.options.length);
    if (q.answer.length === 1) expect("ABCD".indexOf(q.answer), q.prompt).toBeLessThan(q.options.length);
  }
});
it("only breaks questions that are also there whole, so the two can be compared", () => {
  const good = new Map(questions.filter((q) => q.kind === "good").map((q) => [q.prompt, q]));
  for (const q of questions.filter((q) => q.kind === "right answer removed")) {
    const whole = good.get(q.prompt);
    expect(q.options).toEqual(whole.options.filter((_, i) => "ABCD"[i] !== whole.answer));
  }
});
it("counts an answer only when it is the true one", () => {
  const rows = questions.map((q, i) => ({ ...q, said: i ? q.answer : "none" }));
  expect(summary(rows)).toContain("| good (41) | 40 |");
});
