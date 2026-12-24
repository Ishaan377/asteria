import "server-only";
import type { GenerateRequest, ModelReply } from "./client";

/**
 * Adaption's hosted models: quick, and on another company's computers than Gemini, so a bad evening at Google doesn't
 * stop Asteria. The key stays on the server and Adaption is asked to store nothing. Which model has which job was
 * settled by trying nine of them on our own prompts (docs/ADAPTION.md).
 */
const CHAT = "https://api.prod.adaptionlabs.ai/api/v1/chat/completions";
/** What marks a model id as one of theirs: `adaption:<model id>`. */
export const ADAPTION = "adaption:";

type Env = Record<string, string | undefined>;
const pick = (env: Env, name: string, usual: string) => (env.ADAPTION_API_KEY?.trim() ? ADAPTION + (env[name]?.trim() || usual) : undefined);
/** Speaks as Aster: his next question, and his face while someone explains. Undefined when no key is set. */
export const asterModel = (env: Env) => pick(env, "ADAPTION_MODEL", "gemma-4-31b-it");
/** Steps in for Gemini: whole lessons, questions and maps in a few seconds, and it can read a photo. */
export const standInModel = (env: Env) => pick(env, "ADAPTION_STAND_IN_MODEL", "qwen4-35b-a3b");

type Json = Record<string, unknown>;
const isObj = (v: unknown): v is Json => typeof v === "object" && v !== null && !Array.isArray(v);

/**
 * Its strict answer format wants every field named as required, and no others allowed. Unlike Gemini it also keeps to
 * every count, range and length. A length it keeps to by stopping mid-word, so it gets a limit in words and some room
 * to finish the sentence, and `mend` shortens what is still too long.
 */
export function strictFormat(schema: unknown): unknown {
  if (Array.isArray(schema)) return schema.map(strictFormat);
  if (!isObj(schema)) return schema;
  const out: Json = {}, max = schema.type === "string" ? Number(schema.maxLength) : NaN;
  for (const [k, v] of Object.entries(schema)) {
    if (k === "$schema") continue;
    out[k] = k === "properties" && isObj(v) ? Object.fromEntries(Object.entries(v).map(([name, s]) => [name, strictFormat(s)])) : strictFormat(v);
  }
  if (isObj(schema.properties)) Object.assign(out, { required: Object.keys(schema.properties), additionalProperties: false });
  if (max >= 40) Object.assign(out, { maxLength: Math.ceil(max * 1.6), description: [schema.description, `(at most ${Math.floor(max / 8)} words)`].filter(Boolean).join(" ") });
  return out;
}

/** Shortens a text that is over its limit to its last whole sentence that fits, or failing that its last whole word. */
export function endWhole(text: string, max: number): string {
  if (text.length <= max) return text;
  const sentence = /^[\s\S]*[.!?।](?=\s)/.exec(text.slice(0, max + 1))?.[0] ?? "";
  return sentence.length > max * 0.4 ? sentence : text.slice(0, max - 1).replace(/\s+\S*$/, "").replace(/[\s,;:('"–—-]+$/, "") + "…";
}
function mend(value: unknown, schema: unknown): unknown {
  if (!isObj(schema)) return value;
  if (typeof value === "string") return typeof schema.maxLength === "number" && schema.maxLength > 60 ? endWhole(value, schema.maxLength) : value;
  if (Array.isArray(value)) return value.map((v) => mend(v, schema.items));
  if (isObj(value) && isObj(schema.properties)) { const props = schema.properties; return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, mend(v, props[k])])); }
  return value;
}

// One account gets 25 requests a minute, shared by all of Adaption's models and every student.
let left = Infinity, resetsAt = 0;
/** When each may be asked again: one crowded model, or all of them once the minute's requests are gone. */
const pausedUntil = new Map<string, number>(), ALL = "every model";
const number = (headers: Headers, name: string) => Number(headers.get(name) ?? NaN);
function noteLimit({ headers, status }: Response, model: string) {
  const remaining = number(headers, "x-ratelimit-remaining"), reset = number(headers, "x-ratelimit-reset");
  if (Number.isFinite(remaining) && Number.isFinite(reset)) [left, resetsAt] = [remaining, reset * 1000];
  if (status === 429) pausedUntil.set(remaining === 0 ? ALL : model, Date.now() + 1000 * Math.min(60, number(headers, "retry-after") || 20));
}
const freeAgain = (model: string) => Math.max(pausedUntil.get(ALL) ?? 0, pausedUntil.get(model) ?? 0);
/** Whether something optional may use one of this minute's requests, or should leave them for answers students are waiting for. */
export const roomForExtras = (now = Date.now()) => now >= (pausedUntil.get(ALL) ?? 0) && (now >= resetsAt || left > 8);
export const forgetLimitsForTests = () => { [left, resetsAt] = [Infinity, 0]; pausedUntil.clear(); };

export async function askAdaption(req: GenerateRequest, key: string): Promise<ModelReply> {
  // Told to wait, it would only refuse. Say so at once, and let someone else answer.
  const freeAt = freeAgain(req.model);
  if (Date.now() < freeAt) throw Object.assign(new Error("Adaption asked us to wait"), { status: 429, freeAt });
  const response = await fetch(CHAT, {
    method: "POST",
    redirect: "error",
    cache: "no-store",
    signal: req.signal,
    headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: req.model.slice(ADAPTION.length),
      store: false,
      // Thinking turns one second into four. Worth it for a lesson or a question, not for a reply or a face.
      reasoning_effort: req.think ? "low" : "none",
      temperature: 0.4,
      max_completion_tokens: 8000,
      messages: [
        { role: "system", content: req.system },
        {
          role: "user",
          content: req.parts.map((p) => "text" in p ? { type: "text", text: p.text } :
            { type: "image_url", image_url: { url: `data:${p.image.mediaType};base64,${p.image.base64}` } }),
        },
      ],
      response_format: { type: "json_schema", json_schema: { name: "asteria", strict: true, schema: strictFormat(req.jsonSchema) } },
    }),
  });
  noteLimit(response, req.model);
  // Out of credits is like out of quota: there is no point asking again for a while.
  if (!response.ok) throw Object.assign(new Error("Adaption request failed"), response.status === 402 ? { status: 429, daily: true } : { status: response.status, ...(response.status === 429 && { freeAt: freeAgain(req.model) }) });
  const choice = (await response.json())?.choices?.[0];
  if (choice?.finish_reason === "content_filter" || choice?.message?.refusal) return { blocked: true, text: undefined };
  const text = choice?.message?.content;
  if (choice?.finish_reason !== "stop" || typeof text !== "string") return { text: undefined };
  try {
    return { text: JSON.stringify(mend(JSON.parse(text), req.jsonSchema)) };
  } catch {
    return { text };
  }
}
