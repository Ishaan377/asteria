// npm run eval:double-check -- --model <id> --live      31 requests to Adaption, two questions in each, as the app sends them
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { adaption, live } from "../ask.mjs";
import { QUESTIONS_SYSTEM, questionsText } from "../../lib/ai/prompts/opinion.ts";

const here = import.meta.dirname;
/** `answer` is the truth: a letter, "none" when the right answer isn't there, or "several". The checker is never shown it. */
export const questions = JSON.parse(readFileSync(path.join(here, "questions.json"), "utf8"));
export const KINDS = [...new Set(questions.map((q) => q.kind))];
export const summary = (rows) => ["| Questions | It got right |", "|---|---:|", ...KINDS.map((k) => `| ${k} (${rows.filter((r) => r.kind === k).length}) | ${rows.filter((r) => r.kind === k && r.said === r.answer).length} |`)].join("\n");

const format = (n) => ({
  type: "object", additionalProperties: false, required: ["checks"],
  properties: { checks: { type: "array", minItems: n, maxItems: n, items: { type: "object", additionalProperties: false, required: ["work", "answer"], properties: { work: { type: "string", maxLength: 640 }, answer: { type: "string", enum: ["A", "B", "C", "D", "none", "several"] } } } } },
});

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  const args = process.argv.slice(2), { model, key, file } = live(args, Math.ceil(questions.length / 2)), rows = [];
  for (let i = 0; i < questions.length; i += 2) {
    const pair = questions.slice(i, i + 2), asked = pair.map((q) => ({ prompt: q.prompt, options: q.options.map((text) => ({ text })) })), t = Date.now();
    const checks = await adaption({ model, key, temperature: 0, system: QUESTIONS_SYSTEM, user: questionsText(asked), format: format(pair.length) }).then((r) => JSON.parse(r.raw).checks, (e) => pair.map(() => ({ work: "", answer: `failed: ${e.message}` })));
    pair.forEach((q, k) => rows.push({ kind: q.kind, prompt: q.prompt, answer: q.answer, said: checks[k].answer, work: checks[k].work, ms: Date.now() - t }));
  }
  console.log(summary(rows));
  for (const r of rows.filter((r) => r.said !== r.answer)) console.log(`\n${r.kind}: ${r.prompt.slice(0, 140)}\n  said ${r.said}, the answer is ${r.answer}. ${r.work}`);
  mkdirSync(path.join(here, "results"), { recursive: true });
  writeFileSync(path.join(here, "results", `${file}.json`), JSON.stringify({ model, ranAt: new Date().toISOString(), rows }, null, 2) + "\n");
  console.log(`\nSaved experiments/double-check/results/${file}.json`);
}
