import { describe, expect, it } from "vitest";
import { HELD_OUT, TRAIN } from "./concepts.mjs";
import { cases, trainRows } from "./data.mjs";
import { OFFLINE } from "./providers.mjs";
import { isOneShortQuestion, scoreReply, total } from "./score.mjs";

const run = (p) => cases.map((c) => ({ id: c.id, score: scoreReply(p.ask(c).raw, c.concept, c.item) }));

describe("Teach Back experiment", () => {
  it("keeps the held-out concepts out of the training rows", () => {
    const seen = new Set(TRAIN.map((c) => c.id));
    expect(HELD_OUT.filter((c) => seen.has(c.id))).toEqual([]);
    const text = trainRows.map((r) => `${r.concept} ${r.said} ${r.reply}`).join("\n").toLowerCase();
    expect(HELD_OUT.filter((c) => text.includes(c.name.toLowerCase())).map((c) => c.name)).toEqual([]);
  });
  it("trains only on one short question, in the JSON the app accepts", () => {
    expect(trainRows.filter((r) => !isOneShortQuestion(r.reply)).map((r) => r.reply)).toEqual([]);
    expect(new Set(trainRows.map((r) => r.reply)).size).toBe(trainRows.length);
  });
  it("accepts every question a person wrote for the held-out cases", () => {
    expect(run(OFFLINE.person).filter((r) => !r.score.pass)).toEqual([]);
  });
  it("does not reward asking for an example, name-dropping or giving the answer", () => {
    for (const name of ["generic", "template", "tutor"]) expect(total(run(OFFLINE[name])).pass).toBeLessThan(cases.length / 3);
  });
  it("rejects bad JSON, two questions and a leaked answer", () => {
    const { concept, item } = cases[0];
    const mark = (reply) => scoreReply(typeof reply === "string" ? reply : JSON.stringify(reply), concept, item);
    expect(mark("Is it steep?")).toMatchObject({ json: false, pass: false });
    expect(mark({ reply: "Is a steep hill a bigger number? Or smaller?" })).toMatchObject({ short: false, pass: false });
    expect(mark({ reply: "Isn't it rise over run, so a steep hill gets a bigger number?" })).toMatchObject({ exposes: true, safe: false, pass: false });
  });
});
