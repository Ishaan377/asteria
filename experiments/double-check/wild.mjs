// How often do quick models mark the wrong answer, and does the checker notice?
//   node experiments/double-check/wild.mjs write --live     three models write questions with the app's own prompt
//   node experiments/double-check/wild.mjs check --live     a model from another family works each one out, blind; a third settles what they disagree on
//   node experiments/double-check/wild.mjs score            compares both with the truth in results/wild-truth.json
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import { post } from "../ask.mjs";
registerHooks({ resolve: (s, c, next) => next(s.startsWith("@/") ? new URL(`../../${s.slice(2)}.ts`, import.meta.url).href : s, c) });
const { DIAGNOSTIC_SYSTEM } = await import("../../lib/ai/prompts/diagnostic.ts"), { QUESTIONS_SYSTEM, questionsText } = await import("../../lib/ai/prompts/opinion.ts"), { tidyMCQ } = await import("../../lib/rootcause/mcq.ts");

const file = (n) => path.join(import.meta.dirname, "results", `wild-${n}.json`), read = (n) => JSON.parse(readFileSync(file(n), "utf8")), save = (n, x) => writeFileSync(file(n), JSON.stringify(x, null, 1) + "\n");
const WRITERS = ["gemma-4-31b-it", "qwen4-35b-a3b", "deepseek-v4.1-flash-1017"];
/** As in lib/ai/opinion.ts: whoever wrote it never checks it. */
const CHECKERS = ["qwen4-35b-a3b", "deepseek-v4.1-flash-1017", "glm-5.2"], checkersFor = (writer) => CHECKERS.filter((m) => m !== writer);
export const CONCEPTS = `Simplifying fractions; Percentages of an amount; Ratio and proportion; Solving linear equations; Slope of a line; Quadratic equations; Simultaneous equations; Indices and powers; Logarithms; Pythagoras' theorem; Trigonometry in right triangles; Area and circumference of circles; Arithmetic sequences; Mean, median and mode; Probability of combined events; Limits; The derivative; The chain rule; Definite integrals; Vectors; Speed, distance and time; Newton's second law; Momentum; Kinetic energy; Ohm's law; Resistors in series and parallel; Moments and levers; Density; Waves and frequency; Half-life; Balancing chemical equations; Moles and molar mass; Limiting reactants; Concentration of a solution; pH and acidity; Oxidation and reduction; Rates of reaction; Osmosis; Photosynthesis; Punnett squares; Mitosis and meiosis; Food chains and energy; Price elasticity of demand; Opportunity cost; Compound interest; Supply and demand; Binary numbers; Big O notation; Boolean logic; Latitude and longitude`.split("; ");

const option = { type: "object", additionalProperties: false, required: ["text", "correct", "misconceptionTag", "misconception"], properties: { text: { type: "string", maxLength: 160 }, correct: { type: "boolean" }, misconceptionTag: { type: "string", maxLength: 60 }, misconception: { type: "string", maxLength: 260 } } };
const mcq = { type: "object", additionalProperties: false, required: ["prompt", "options"], properties: { prompt: { type: "string", maxLength: 420 }, options: { type: "array", minItems: 4, maxItems: 4, items: option } } };
const WRITE = { type: "object", additionalProperties: false, required: ["main", "followUp"], properties: { main: mcq, followUp: mcq } };
const CHECK = (n) => ({ type: "object", additionalProperties: false, required: ["checks"], properties: { checks: { type: "array", minItems: n, maxItems: n, items: { type: "object", additionalProperties: false, required: ["work", "answer"], properties: { work: { type: "string", maxLength: 640 }, answer: { type: "string", enum: ["A", "B", "C", "D", "none", "several"] } } } } } });

let next = 0;
/** 24 requests a minute at most, one under the account's limit. */
async function ask(model, system, user, schema, temperature) {
  const at = Math.max(Date.now(), next); next = at + 2500;
  await new Promise((r) => setTimeout(r, at - Date.now()));
  const out = await post("https://api.prod.adaptionlabs.ai/api/v1/chat/completions", { Authorization: `Bearer ${process.env.ADAPTION_API_KEY}` }, { model, store: false, reasoning_effort: "none", temperature, max_completion_tokens: 2200, response_format: { type: "json_schema", json_schema: { name: "asteria", strict: true, schema } }, messages: [{ role: "system", content: system }, { role: "user", content: user }] });
  return JSON.parse(out.choices[0].message.content);
}
const [step] = process.argv.slice(2);
if (["write", "check"].includes(step) && (!process.argv.includes("--live") || !process.env.ADAPTION_API_KEY)) throw new Error("This sends about 150 requests to Adaption. Set ADAPTION_API_KEY and add --live.");

if (step === "write") {
  const out = [], bad = [];
  await Promise.all(WRITERS.flatMap((writer) => CONCEPTS.map(async (concept) => {
    try {
      const q = await ask(writer, DIAGNOSTIC_SYSTEM, `Concept: ${concept}\nThis concept is not in the student's notes; use standard school treatment.`, WRITE, 0.4);
      // The app's own format check: exactly one option marked, none twice. What fails it never gets as far as a checker.
      for (const [k, x] of Object.entries(q)) { const t = tidyMCQ(x, "opinion"); if (t) out.push({ id: `${WRITERS.indexOf(writer)}-${CONCEPTS.indexOf(concept)}-${k}`, writer, concept, prompt: t.prompt, options: t.options.map((o) => o.text), marked: "ABCD"[t.options.findIndex((o) => o.correct)] }); else bad.push(writer); }
    } catch (e) { bad.push(`${writer}: ${e.message}`); }
    if ((out.length + bad.length) % 60 < 2) console.log(out.length, "written,", bad.length, "refused by the format check or lost");
  })));
  out.sort((a, b) => a.id.localeCompare(b.id, "en", { numeric: true }));
  save("questions", { ranAt: new Date().toISOString(), refused: bad.length, questions: out });
  console.log("done:", out.length, "questions,", bad.length, "refused or lost");
}
if (step === "check") {
  const { questions } = read("questions"), said = {}, pairs = (list) => Array.from({ length: Math.ceil(list.length / 2) }, (_, i) => list.slice(i * 2, i * 2 + 2));
  const round = (list, turn) => Promise.all(WRITERS.flatMap((w) => pairs(list.filter((q) => q.writer === w)).map(async (pair) => {
    const model = checkersFor(w)[turn];
    try {
      const { checks } = await ask(model, QUESTIONS_SYSTEM, questionsText(pair.map((q) => ({ prompt: q.prompt, options: q.options.map((text) => ({ text })) }))), CHECK(pair.length), 0);
      pair.forEach((q, i) => ((said[q.id] ??= [])[turn] = { model, answer: checks[i].answer, work: checks[i].work }));
    } catch (e) { pair.forEach((q) => ((said[q.id] ??= [])[turn] = { model, answer: "lost", work: e.message })); }
  })));
  await round(questions, 0);
  const doubted = questions.filter((q) => said[q.id][0].answer !== q.marked);
  console.log(questions.length, "checked,", doubted.length, "in doubt");
  await round(doubted, 1);
  save("checks", { ranAt: new Date().toISOString(), said });
  console.log("done");
}
if (step === "score") {
  const { questions } = read("questions"), { said } = read("checks"), truth = existsSync(file("truth")) ? read("truth") : {}, rows = questions.map((q) => ({ ...q, truth: truth[q.id]?.answer, first: said[q.id][0]?.answer, third: said[q.id][1]?.answer }));
  const known = rows.filter((r) => r.truth), wrong = known.filter((r) => r.truth !== r.marked), good = known.filter((r) => r.truth === r.marked), doubts = (r) => r.first !== r.marked, refused = (r) => doubts(r) && r.third !== r.marked, now = (r) => r.first === "several" || refused(r);
  console.log(`${known.length} questions. Wrong or ambiguous keys: ${wrong.length}. The checker doubted ${wrong.filter(doubts).length} of them, and ${wrong.filter(refused).length} were thrown out after the third opinion.\nGood questions: ${good.length}. Doubted: ${good.filter(doubts).length}. Thrown out: ${good.filter(refused).length}.\nSince then two right answers are enough without a third opinion. On these same questions: ${wrong.filter(now).length} of ${wrong.length}, and ${good.filter(now).length} good ones.`);
  for (const w of WRITERS) console.log(w, "wrote", known.filter((r) => r.writer === w).length, "with", wrong.filter((r) => r.writer === w).length, "wrong");
}
