// Aster's face while someone is still typing. Each explanation here was written for this project and is labelled wrong,
// thin or right; some of the right ones are cut off half-way, because nobody should look confused at an unfinished sentence.
import { adaption } from "../ask.mjs";
import { GLANCE_SYSTEM, glanceUserText } from "../../lib/ai/prompts/glance.ts";
import { TRAIN } from "./concepts.mjs";

const FORMAT = { type: "object", additionalProperties: false, required: ["mood"], properties: { mood: { type: "string", enum: ["curious", "puzzled", "got it"] } } };
const every = (rows, n) => rows.filter((_, i) => i % Math.max(1, Math.floor(rows.length / n)) === 0).slice(0, n);
const said = (kind, label) => TRAIN.flatMap((c) => c[kind].map(([text]) => ({ concept: c.name, label, said: text })));
const right = said("c", "right"), half = (s) => s.split(" ").slice(0, Math.ceil(s.split(" ").length * 0.55)).join(" ");

export const LABELS = ["wrong", "thin", "right", "right, half typed"], FACES = ["puzzled", "curious", "got it"];
export const faces = [...every(said("m", "wrong"), 22), ...every(said("p", "thin"), 14), ...every(right, 22), ...every(right, 14).map((r) => ({ ...r, label: LABELS[3], said: half(r.said) }))];

export async function face(row, model, key) {
  const { raw } = await adaption({ model, key, temperature: 0, system: GLANCE_SYSTEM, user: glanceUserText(row.concept, row.said), format: FORMAT });
  return JSON.parse(raw).mood;
}

export const table = (rows) => [`| The explanation is | He looks puzzled | He just listens | He gets it |`, "|---|---:|---:|---:|",
  ...LABELS.map((l) => `| ${l} (${rows.filter((r) => r.label === l).length}) | ${FACES.map((f) => rows.filter((r) => r.label === l && r.mood === f).length).join(" | ")} |`)].join("\n");
