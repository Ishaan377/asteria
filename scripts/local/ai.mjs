// A stand-in for the Gemini API, for development and tests on this computer. It answers every request this app makes
// at once, with simple content in the right shape, so whole journeys can be tried without a key, a quota or a wait.
// The subject matter is only as clever as a template: use a real key to judge the teaching.
import { createServer } from "node:http";

const option = (text, correct, tag = "", misconception = "") => ({ text, correct, misconceptionTag: tag, misconception });
const question = (topic, i) => ({
  prompt: `Practice question ${i} on ${topic}: which statement is right?`,
  options: [option(`The true statement about ${topic}, version ${i}`, true), option(`A common slip about ${topic}, version ${i}`, false, "common-slip", `Mixes up ${topic} with the idea beneath it.`), option(`The reverse of ${topic}, version ${i}`, false, "reversed", `Has ${topic} the wrong way round.`), option(`Something unrelated, version ${i}`, false, "guess", "Picked without a reason.")],
  explanation: `Version ${i} follows straight from what ${topic} means.`,
});
const slug = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "").slice(0, 40);

/** Concepts from the headings of the notes, each resting on the one or two before it. */
function map(notes) {
  const page = (at) => Number([...notes.slice(0, at).matchAll(/^\[page (\d+)\]/gm)].at(-1)?.[1] ?? 0);
  const heads = [...notes.matchAll(/^\s*\d+[.)]\s+([^\n]{3,50})$/gm)].map((m) => ({ name: m[1].trim(), page: page(m.index) })).slice(0, 14);
  const list = heads.length >= 3 ? heads : ["Foundations", "Core idea", "Method", "Application"].map((name) => ({ name, page: 0 }));
  const nodes = list.map((h) => ({ id: slug(h.name), name: h.name, summary: `What ${h.name} means and when to use it.`, pages: h.page ? [h.page] : [], fromNotes: h.page > 0 }));
  const links = nodes.flatMap((n, i) => [i - 1, i - 3].filter((j) => j >= 0).map((j) => ({ source: nodes[j].id, target: n.id, strength: 0.8 })));
  return { title: "Your notes", nodes, links };
}

/** What to answer is read from the shape that was asked for, the way the real model reads the schema. */
export function answer(schema, text) {
  const has = (...keys) => keys.every((k) => schema?.properties?.[k]);
  const topic = /^Concept(?: being explained)?: ([^\n(]+)/m.exec(text)?.[1].trim() ?? "this idea";
  if (has("nodes", "links")) return map(text);
  if (has("main", "followUp")) {
    const used = /already answered these questions[^\n]*\n((?:- [^\n]*\n?)+)/.exec(text)?.[1].trim().split("\n").length ?? 0;
    return { main: question(topic, used + 1), followUp: question(topic, used + 2) };
  }
  if (has("keyIdea", "check")) return { keyIdea: `${topic} is one idea you can say in a sentence.`, explanation: `Start from what you know.\n\nThen ${topic} is the next step, one thing at a time.`, workedExample: `Problem: use ${topic} once\nWrite down what you know\nUse ${topic}\nCheck the answer makes sense`, cites: [], check: [question(topic, 3), question(topic, 4), question(topic, 5)] };
  if (has("reply")) return { reply: `Wait, why does that work for ${topic}?`, mood: "puzzled" };
  if (has("verdict", "summary")) return { good: [`You explained what ${topic} is for.`], skipped: [], wrong: [], verdict: "correct", summary: "Clear enough to teach a friend." };
  if (has("problem", "steps")) return { problem: `Use ${topic} to solve the problem.`, steps: [1, 2, 3, 4].map((i) => ({ text: `Step ${i} of the working on ${topic}`, flawed: i === 3, misconceptionTag: i === 3 ? "common-slip" : "", misconception: i === 3 ? `Mixes up ${topic} with the idea beneath it.` : "", fix: i === 3 ? "Step 3, done the right way round" : "" })) };
  if (has("readable", "lines")) return { readable: true, lines: ["6/8", "= 3/8"], brokenLine: 1, nodeId: "", misconceptionTag: "common-slip", misconception: "Only the top was divided.", explanation: "The bottom has to be divided too.", correctedLine: "= 3/4" };
  if (has("pairs")) {
    const ids = [...text.slice(text.indexOf("Concepts (id")).matchAll(/^([\p{L}\p{N}][\p{L}\p{N}\p{M}_-]*): /gmu)].map((m) => m[1]), item = (i, side) => ({ prompt: `Question ${side}${i}`, options: ["One", "Two", "Three", "Four"], answer: i % 4 });
    return { pairs: [0, 1, 2, 3, 4, 5].map((i) => ({ nodeId: ids[i % Math.max(1, ids.length)] ?? "", a: item(i, "A"), b: item(i, "B") })) };
  }
  return {};
}

/** @param {{ port?: number, wait?: number }} [options] `wait` answers slowly, in milliseconds, to see how waiting looks */
export async function startAI({ port = 54322, wait = 300 } = {}) {
  const server = createServer(async (req, res) => {
    let body = "";
    for await (const c of req) body += c;
    const ask = JSON.parse(body || "{}"), text = [ask.systemInstruction, ...(ask.contents ?? [])].flatMap((c) => c?.parts ?? []).map((p) => p.text ?? "").join("\n");
    await new Promise((r) => setTimeout(r, wait));
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ candidates: [{ content: { role: "model", parts: [{ text: JSON.stringify(answer(ask.generationConfig?.responseJsonSchema, text)) }] }, finishReason: "STOP" }] }));
  });
  await new Promise((resolve, reject) => server.once("error", reject).listen(port, "127.0.0.1", resolve));
  return { url: `http://127.0.0.1:${server.address().port}`, close: () => new Promise((r) => server.close(r)) };
}
