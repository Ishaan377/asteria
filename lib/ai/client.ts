import { z } from "zod";
import type { AIPhase, Report } from "./progress";

export type AIPart = { text: string } | { image: { base64: string; mediaType: string } };
export type AIErrorCode = "blocked" | "invalid" | "busy" | "limit" | "quota" | "api" | "timeout" | "rate" | "cancelled" | "pending";

const MESSAGES: Record<AIErrorCode, string> = {
  blocked: "The AI declined to answer that one. Try rewording it.",
  invalid: "The AI returned an incomplete or inconsistent answer. Try again.",
  timeout: "The AI took too long to respond. Try again.",
  rate: "Too many AI requests at once. Wait a minute before retrying.",
  cancelled: "The request was cancelled.",
  pending: "This request is already running. Check the original tab before retrying.",
  busy: "The free AI is busy right now. Wait a minute and try again.",
  limit: "You've reached today's AI limit. It resets tomorrow; everything you've made is saved.",
  quota: "Today's free AI allowance is used up. It resets once a day, and everything you've made is saved.",
  api: "Couldn't reach the AI. Check your connection and try again.",
};

export class AIError extends Error {
  code: AIErrorCode;
  userMessage: string;
  constructor(code: AIErrorCode, detail?: string) {
    super(detail ?? code);
    this.code = code;
    this.userMessage = MESSAGES[code];
  }
}

export type ModelReply = { text: string | undefined; blocked?: boolean };
/** `jsonSchema` is the whole answer format, limits included. Each provider is sent the version of it that it can work with. */
export type GenerateRequest = {
  model: string; system: string; parts: AIPart[]; jsonSchema: unknown; signal: AbortSignal; timeoutMs: number;
  /** Let the stand-in work things out before it writes. In a hurry it marked 1 answer key in 12 wrongly; thinking first, none of 38. */
  think?: boolean;
};

export interface AIDeps {
  /** Models to try in order. Each has its own daily quota, so falling back multiplies the free allowance. */
  models: string[];
  /** Another company's model (Adaption's), next in line after the main one: it still answers when Google is busy or out of free requests. */
  standIn?: string;
  /** The model that speaks as Aster, asked first for his questions. */
  aster?: string;
  backup?: string;
  /** Throws `{ status: 429, daily: true }` when a model is out of its daily quota, `{ status: 503 | 429 }` when it's busy, with `freeAt` if it said when to come back. */
  generate(req: GenerateRequest): Promise<ModelReply>;
  store: {
    bump(userId: string): Promise<number>;
    isGuest(userId: string): Promise<boolean>;
    cacheGet(key: string): Promise<unknown | undefined>;
    cacheSet(key: string, value: unknown, ttlHours: number): Promise<void>;
  };
  sleep(ms: number, signal?: AbortSignal): Promise<void>;
}

let testDeps: AIDeps | null = null;
export function setAIDepsForTests(deps: AIDeps | null) {
  testDeps = deps;
  outOfQuota.clear();
  coolingUntil.clear();
}

/** Models that ran out of their daily quota, and when to try them again (the quota resets once a day; check hourly). */
const outOfQuota = new Map<string, number>();
const QUOTA_PAUSE_MS = 60 * 60 * 1000;

// A slow model can cost a whole class the same wait on every question. Prefer healthy models
// on this warm instance, retaining the configured order among equals and all fallbacks.
const coolingUntil = new Map<string, number>();
function readyFirst(models: string[]) {
  const now = Date.now();
  const cooldown = (m: string) => Math.max(0, (coolingUntil.get(m) ?? 0) - now);
  return [...models].sort((a, b) => cooldown(a) - cooldown(b));
}

async function deps(): Promise<AIDeps> {
  if (testDeps) return testDeps;
  const mod = await import("./live");
  return mod.liveDeps();
}

function limitFor(guest: boolean) {
  const v = Number(guest ? process.env.AI_DAILY_LIMIT_GUEST : process.env.AI_DAILY_LIMIT_USER);
  return Number.isFinite(v) && v > 0 ? v : guest ? 50 : 150;
}

// A healthy model writes a question or a lesson in about five seconds and a map in ten. After `hedgeMs` of silence the
// next model is asked as well; `attemptMs` is one model's limit and `capMs` the whole request's.
const PATIENCE = {
  small: { hedgeMs: 6_000, attemptMs: 40_000, capMs: 50_000 },
  large: { hedgeMs: 16_000, attemptMs: 80_000, capMs: 100_000 },
};

/** As long as one provider asks anyone to wait: a minute, and a moment for its clock and ours to differ. */
const LONGEST_WAIT = 62_000;

// Start the clock at route entry. Leave 30 seconds for persistence and returning the response.
export function aiBudget(signal?: AbortSignal, large = false, allowBackup = false) {
  return { deadline: Date.now() + 270_000, ...(large ? PATIENCE.large : PATIENCE.small), signal, allowBackup };
}
type Budget = ReturnType<typeof aiBudget>;

function remaining(budget: Budget) {
  const ms = budget.deadline - Date.now();
  if (budget.signal?.aborted) throw new AIError("cancelled");
  if (ms <= 0) throw new AIError("timeout");
  return ms;
}

// Also race the deadline locally in case a transport ignores cancellation while reading the body.
async function generate(d: AIDeps, budget: Budget, request: Omit<GenerateRequest, "signal" | "timeoutMs">) {
  const timeoutMs = Math.min(remaining(budget), budget.attemptMs);
  const controller = new AbortController();
  const cancel = () => controller.abort();
  const timer = setTimeout(cancel, timeoutMs);
  budget.signal?.addEventListener("abort", cancel, { once: true });
  const expired = new Promise<never>((_, reject) => {
    controller.signal.addEventListener("abort", () => reject(new AIError("timeout")), { once: true });
  });
  try {
    return await Promise.race([expired, d.generate({ ...request, timeoutMs, signal: controller.signal })]);
  } finally {
    clearTimeout(timer);
    budget.signal?.removeEventListener("abort", cancel);
  }
}

// Send the validation rules, never the rejected answer or a student's notes, as correction instructions.
function feedback(error: z.ZodError) {
  return error.issues.slice(0, 5).map((issue) => `${issue.path.join(".") || "response"}: ${issue.message}`).join("\n");
}

const TRANSIENT = new Set([408, 429, 500, 502, 503, 504, 529]);

function failure(model: string, e: unknown) {
  const err = e as { status?: number; daily?: boolean; name?: string } | null;
  if (err?.status === 429 && err.daily) {
    outOfQuota.set(model, Date.now() + QUOTA_PAUSE_MS);
    return "quota";
  }
  const timeout = err?.status === 408 || err?.status === 504 || err?.name === "TimeoutError" ||
    err?.name === "AbortError" || (e instanceof AIError && e.code === "timeout");
  if (timeout || TRANSIENT.has(err?.status ?? 0) || e instanceof TypeError) {
    coolingUntil.set(model, Date.now() + (timeout ? 300_000 : 30_000));
    return timeout ? "timeout" : err?.status === 429 ? "rate" : e instanceof TypeError ? "network" : "busy";
  }
  return "api";
}

/** Kept beside a saved answer, where the format check ignores it: who wrote it, and whether another AI agreed. */
const BY = "_by";

/** Cache and fresh results must pass the same structural and feature-specific checks. */
export async function callJSON<T>(opts: {
  userId: string;
  schema: z.ZodType<T>;
  system: string;
  parts: AIPart[];
  cacheKey?: string;
  cacheTtlH?: number;
  /** For Aster's next question: his own model is asked first, with this shorter prompt. It never holds the student's notes. */
  teachPrompt?: string;
  budget?: Budget;
  report?: Report;
  repair?: (value: unknown) => unknown;
  /** A second look at an answer that fits the format. An objection sends it back to be written again. */
  verify?: (data: T, writer: string, signal: AbortSignal) => Promise<{ checked: boolean; objection: string | null }>;
  /** Told which model wrote the accepted answer, so a fallback is never mistaken for the first choice, and whether another AI agreed with it. */
  served?: (model: string, checked: boolean) => void;
}): Promise<T> {
  const budget = opts.budget ?? aiBudget();
  remaining(budget);
  const d = await deps();
  if (opts.cacheKey) {
    opts.report?.("cache");
    const hit = await d.store.cacheGet(opts.cacheKey);
    if (hit !== undefined) {
      const ok = opts.schema.safeParse(hit);
      if (ok.success) {
        opts.report?.("cached");
        const by = (hit as { [BY]?: { model: string; checked: boolean } } | null)?.[BY];
        if (by) opts.served?.(by.model, by.checked);
        return ok.data;
      }
    }
  }

  const models = [...d.models];
  if (d.backup && budget.allowBackup) models.splice(1, 0, d.backup);
  if (d.standIn) models.splice(1, 0, d.standIn);
  const aster = opts.teachPrompt ? d.aster : undefined;
  if (aster) models.unshift(aster);
  // Settings can give two jobs to one model. It is asked once.
  const chain = [...new Set(models)].filter((m) => (outOfQuota.get(m) ?? 0) <= Date.now());
  if (!chain.length) throw new AIError(models.length ? "quota" : "api");
  remaining(budget);
  const used = await d.store.bump(opts.userId);
  if (used > limitFor(await d.store.isGuest(opts.userId))) throw new AIError("limit");

  const jsonSchema = z.toJSONSchema(opts.schema, { target: "draft-7" });
  // Keep a provider outage from occupying the whole serverless function.
  if (opts.budget) budget.deadline = Math.min(budget.deadline, Date.now() + budget.capMs);
  let correction = "";
  let phase: AIPhase = "generating";
  let failed = false;
  let transient: AIErrorCode = "busy";
  // Extra calls per operation, shared between corrections and retries across all models.
  let extras = Math.max(2, chain.length - 2);
  const corrected = new Set<string>();
  /** Models that said when they can be asked again. */
  const freeAt = new Map<string, number>();
  // Stops whoever is still thinking once there is an answer, or once there can't be one.
  const over = new AbortController();
  const signal = budget.signal ? AbortSignal.any([budget.signal, over.signal]) : over.signal;

  type Turn = { model: string; answer?: { data: T; checked: boolean }; again?: boolean; error?: unknown };
  /** One model's turn, with one correction if its answer breaks the format. */
  const ask = async (model: string, waiting: string[]): Promise<Turn> => {
    const teaching = model === aster;
    for (;;) {
      const system = correction
        ? `${opts.system}\n\nRegenerate the complete JSON response. Fix these validation errors:\n${correction}`
        : opts.system;
      let reply: ModelReply;
      opts.report?.(model === d.backup ? "backup" : phase);
      try {
        const parts = teaching ? [{ text: opts.teachPrompt! }] : opts.parts;
        const attemptMs = teaching ? Math.min(8_000, budget.attemptMs) : budget.attemptMs;
        reply = await generate(d, { ...budget, signal, attemptMs }, { model, system, parts, jsonSchema, think: model === d.standIn });
      } catch (e) {
        if (over.signal.aborted) return { model };
        remaining(budget);
        const problem = failure(model, e), back = (e as { freeAt?: number } | null)?.freeAt;
        if (back) freeAt.set(model, back);
        if (!testDeps) console.warn("AI attempt failed", { model, reason: problem });
        phase = "fallback";
        if (problem === "api") failed = true;
        if (problem === "api" || problem === "quota") return { model };
        transient = problem === "network" ? "api" : problem;
        phase = problem === "timeout" ? "timeout" : problem === "rate" ? "rate" : "busy";
        return { model, again: !teaching };
      }

      if (over.signal.aborted) return { model };
      remaining(budget);
      if (reply.blocked) throw new AIError("blocked");
      coolingUntil.delete(model);
      opts.report?.("checking");
      let parsed: unknown;
      try {
        parsed = JSON.parse(reply.text ?? "");
      } catch {
        parsed = undefined;
      }
      let ok = opts.schema.safeParse(parsed);
      if (!ok.success && opts.repair) {
        const repaired = opts.schema.safeParse(opts.repair(parsed));
        if (repaired.success) ok = repaired;
        else console.warn("Map validation failed", parsed === undefined ? "invalid_json" :
          ok.error.issues.slice(0, 4).map(i => ({ path: i.path.join("."), code: i.code })));
      }
      let objection: string | null = null;
      if (ok.success) {
        if (!opts.verify) return { model, answer: { data: ok.data, checked: false } };
        opts.report?.("opinion");
        const opinion = await opts.verify(ok.data, model, signal);
        if (over.signal.aborted) return { model };
        remaining(budget);
        if (!opinion.objection) return { model, answer: { data: ok.data, checked: opinion.checked } };
        objection = opinion.objection;
      }
      if (teaching && models.length > 1) {
        phase = "fallback";
        return { model };
      }
      correction = objection ?? (parsed === undefined || ok.success ? "Return a complete, valid JSON object without markdown." : feedback(ok.error));
      if (!testDeps) console.warn("AI response rejected", { model, reason: objection ? "opinion" : parsed === undefined ? "json" : "validation" });
      phase = "correcting";
      if (model === models[0] && d.backup && budget.allowBackup && waiting.includes(d.backup)) return { model };
      if (!extras || corrected.has(model)) return { model };
      corrected.add(model);
      extras--;
    }
  };

  /**
   * Asks the models in order: the next one starts as soon as one fails. One that is only slow keeps thinking while the
   * next starts beside it, and the first valid answer wins. Returns the models worth trying again if nobody had one.
   */
  const askAll = async (order: string[], retrying: boolean): Promise<{ won?: Turn; again: string[] }> => {
    const waiting = [...order], again: string[] = [];
    const thinking = new Map<string, Promise<Turn>>();
    for (;;) {
      if (waiting.length && retrying && !extras) again.push(...waiting.splice(0));
      const model = waiting.shift();
      if (model) {
        if (retrying) extras--;
        thinking.set(model, ask(model, waiting).catch((error: unknown) => ({ model, error })));
      }
      if (!thinking.size) return { again };
      let timer: ReturnType<typeof setTimeout> | undefined;
      const turns: Promise<Turn | null>[] = [...thinking.values()];
      // Aster's questions usually take Adaption a second, so three of silence is long enough to ask Google too.
      const patience = aster && thinking.size === 1 && thinking.has(aster) ? 3_000 : budget.hedgeMs;
      if (waiting.length) turns.push(new Promise((silent) => { timer = setTimeout(silent, patience, null); }));
      const turn = await Promise.race(turns);
      clearTimeout(timer);
      if (!turn) {
        phase = "slow";
        continue;
      }
      thinking.delete(turn.model);
      if (turn.error) throw turn.error;
      if (turn.answer) {
        // The ones it overtook go to the back of the queue for a minute.
        for (const m of thinking.keys()) coolingUntil.set(m, Math.max(coolingUntil.get(m) ?? 0, Date.now() + 60_000));
        return { won: turn, again };
      }
      if (turn.again) again.push(turn.model);
    }
  };

  const accept = async ({ model, answer }: Turn) => {
    over.abort();
    const { data, checked } = answer!;
    if (opts.cacheKey) await d.store.cacheSet(opts.cacheKey, opts.served ? { ...data, [BY]: { model, checked } } : data, opts.cacheTtlH ?? 24 * 7);
    opts.served?.(model, checked);
    return data;
  };

  let pending = readyFirst(chain);
  try {
    for (let round = 0; pending.length; round++) {
      if (round > 0) {
        if (!extras) break;
        // Equal jitter, with a one-second cap on the first retry and two on the second.
        const delay = Math.round(500 * 2 ** (round - 1) * (1 + Math.random()));
        if (remaining(budget) <= delay) throw new AIError(transient);
        try {
          await d.sleep(delay, budget.signal);
        } catch (e) {
          remaining(budget);
          throw e;
        }
        pending = readyFirst(pending);
      }
      const { won, again } = await askAll(pending, round > 0);
      if (won?.answer) return await accept(won);
      pending = again;
    }
    // Nobody could answer, but one of them said when to come back. Half a minute's wait beats an error.
    const [patient, at] = [...freeAt].filter(([m]) => !corrected.has(m)).sort((a, b) => a[1] - b[1])[0] ?? [];
    const wait = at === undefined ? Infinity : Math.max(0, at - Date.now()) + 400;
    if (patient && opts.budget && wait <= LONGEST_WAIT) {
      remaining(budget);
      budget.deadline = Math.min(opts.budget.deadline + LONGEST_WAIT, Date.now() + wait + budget.attemptMs);
      opts.report?.("queue");
      await d.sleep(wait, budget.signal).catch(() => remaining(budget));
      coolingUntil.delete(patient);
      phase = "generating";
      const { won } = await askAll([patient], false);
      if (won?.answer) return await accept(won);
    }
  } finally {
    over.abort();
  }
  if (pending.length) throw new AIError(transient);
  if (correction) throw new AIError("invalid");
  throw new AIError(failed ? "api" : "quota");
}

/** Converts any error from an AI route into a JSON response body + status. */
export function aiErrorResponse(e: unknown): { body: { error: string; code: string }; status: number } {
  if (e instanceof AIError) {
    const status = { limit: 429, rate: 429, busy: 503, quota: 429, blocked: 422, timeout: 504, cancelled: 499, pending: 409, invalid: 502, api: 502 }[e.code];
    if (!testDeps) console.warn("AI request failed", { code: e.code, status });
    return { body: { error: e.userMessage, code: e.code }, status };
  }
  console.error("AI operation failed outside model generation");
  return { body: { error: "Something went wrong. Try again.", code: "api" }, status: 500 };
}
