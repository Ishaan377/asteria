// npm run eval:teachback                                         offline baselines, no key, no network
// npm run eval:teachback -- data                                 write the training and held-out files
// npm run eval:teachback -- adaption --model <id> --live         one paid-or-metered request per held-out case (24)
// npm run eval:teachback -- compare results/a.json results/b.json
// npm run eval:teachback -- faces --model <id> --live           his face while someone types: 72 requests to Adaption
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { SYSTEM, cases, trainRows } from "./data.mjs";
import { live } from "../ask.mjs";
import { face, faces, table as faceTable } from "./faces.mjs";
import { LIVE, OFFLINE } from "./providers.mjs";
import { MARKS, scoreReply, total } from "./score.mjs";

const here = import.meta.dirname;
const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const option = (name) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : undefined);
const what = args[0]?.startsWith("--") ? undefined : args[0];
const HEADS = { json: "valid JSON", short: "one short question", relevant: "on topic", exposes: "probes the gap", safe: "no answer given", pass: "all five" };

const line = (name, t, n) => `| ${name} | ${MARKS.map((m) => `${t[m]}/${n}`).join(" | ")} |`;
const table = (runs) => [`| Answered by | ${MARKS.map((m) => HEADS[m]).join(" | ")} |`, `|---|${MARKS.map(() => "---:").join("|")}|`, ...runs.map((r) => line(r.name, total(r.rows), r.rows.length))].join("\n");

async function run(name, ask) {
  const rows = [];
  for (const c of cases) {
    let out;
    try {
      out = await ask(c);
    } catch (e) {
      out = { raw: "", model: null, error: e instanceof Error ? e.message : "failed" };
    }
    rows.push({ id: c.id, kind: c.item.kind, said: c.item.said, raw: out.raw, answeredBy: out.model, error: out.error, score: scoreReply(out.raw, c.concept, c.item) });
  }
  return { name, rows };
}

function save(file, body) {
  mkdirSync(path.join(here, "results"), { recursive: true });
  writeFileSync(path.join(here, "results", file), body);
  console.log(`Saved experiments/teachback/results/${file}`);
}

if (what === "data") {
  const jsonl = (rows) => rows.map((r) => JSON.stringify(r)).join("\n") + "\n";
  mkdirSync(path.join(here, "data"), { recursive: true });
  writeFileSync(path.join(here, "data", "train.jsonl"), jsonl(trainRows.map(({ prompt, completion }) => ({ prompt, completion }))));
  writeFileSync(path.join(here, "data", "held-out.jsonl"), jsonl(cases.map((c) => ({ id: c.id, kind: c.item.kind, system: SYSTEM, user: c.user }))));
  console.log(`${trainRows.length} training rows and ${cases.length} held-out cases written to experiments/teachback/data`);
} else if (what === "compare") {
  const runs = args.slice(1).map((f) => JSON.parse(readFileSync(path.resolve(here, f), "utf8")));
  if (runs.length < 2) throw new Error("Name two result files to compare.");
  console.log(table(runs));
  const [a, b] = runs;
  const better = b.rows.filter((r, i) => r.score.pass && !a.rows[i].score.pass).map((r) => r.id);
  const worse = b.rows.filter((r, i) => !r.score.pass && a.rows[i].score.pass).map((r) => r.id);
  console.log(`\nPassed only by ${b.name}: ${better.join(", ") || "none"}\nPassed only by ${a.name}: ${worse.join(", ") || "none"}`);
} else if (what === "faces") {
  const { model, key, file } = live(args, faces.length), rows = [];
  for (const f of faces) rows.push({ ...f, mood: await face(f, model, key).catch((e) => `failed: ${e.message}`) });
  console.log(faceTable(rows) + `\n\n${rows.filter((r) => r.mood.startsWith("failed")).length} of ${rows.length} requests failed.`);
  save(`faces-${file}.json`, JSON.stringify({ model, ranAt: new Date().toISOString(), rows }, null, 2) + "\n");
} else if (what && LIVE[what]) {
  const { key, ask } = LIVE[what], model = option("model"), secret = process.env[key];
  if (!model) throw new Error("Name the model with --model.");
  if (!flag("live")) throw new Error(`This would send ${cases.length} requests to ${what}. Add --live to go ahead.`);
  if (!secret) throw new Error(`${key} is not set.`);
  const result = await run(`${what}: ${model}`, (c) => ask(c, SYSTEM, model, secret));
  const failed = result.rows.filter((r) => r.error).length;
  console.log(table([result]) + `\n\n${failed} of ${result.rows.length} requests failed.`);
  save(`${what}-${model.replace(/[^a-z0-9.-]+/gi, "_")}.json`, JSON.stringify({ ...result, provider: what, requestedModel: model, ranAt: new Date().toISOString() }, null, 2) + "\n");
} else if (what) {
  throw new Error(`Unknown command "${what}". Try: data, compare, ${Object.keys(LIVE).join(", ")}.`);
} else {
  const runs = [];
  for (const [name, p] of Object.entries(OFFLINE)) runs.push({ ...(await run(name, async (c) => p.ask(c))), about: p.about });
  const text = table(runs);
  console.log(text);
  if (flag("save")) save("offline.md", `Offline baselines on ${cases.length} held-out cases. No AI model answered any of these.\n\n${text}\n\n${runs.map((r) => `- **${r.name}**: ${r.about}`).join("\n")}\n`);
}
