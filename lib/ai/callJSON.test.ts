import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { AIError, aiBudget, aiErrorResponse, callJSON, setAIDepsForTests, type AIDeps, type ModelReply } from "./client";
import { DiagnosticSchema, mapForNotes, repairMap } from "./schemas";

const schema = z.object({ answer: z.number() });

function makeDeps(replies: (ModelReply | Error)[]) {
  const usage = new Map<string, number>();
  const cache = new Map<string, unknown>();
  let calls = 0;
  const deps: AIDeps = {
    generate: async () => {
      const r = replies[Math.min(calls, replies.length - 1)];
      calls++;
      if (r instanceof Error) throw r;
      return r;
    },
    store: {
      bump: async (userId) => {
        const v = (usage.get(userId) ?? 0) + 1;
        usage.set(userId, v);
        return v;
      },
      isGuest: async (userId) => userId.startsWith("guest"),
      cacheGet: async (k) => cache.get(k),
      cacheSet: async (k, v) => void cache.set(k, v),
    },
    sleep: async () => {},
    models: ["only-model"],
  };
  return { deps, calls: () => calls, usage };
}

/** Deps with several models, each answering from its own script; records which models were asked. */
function makeModelDeps(script: Record<string, (ModelReply | Error)[]>) {
  const asked: string[] = [];
  const seen = new Map<string, number>();
  const base = makeDeps([]);
  const deps: AIDeps = {
    ...base.deps,
    models: Object.keys(script),
    generate: async (req) => {
      asked.push(req.model);
      const list = script[req.model];
      const n = seen.get(req.model) ?? 0;
      seen.set(req.model, n + 1);
      const r = list[Math.min(n, list.length - 1)];
      if (r instanceof Error) throw r;
      return r;
    },
  };
  return { deps, asked };
}

const outOfQuota = () => Object.assign(new Error("429 quota"), { status: 429, daily: true });
const busy = () => Object.assign(new Error("503 high demand"), { status: 503 });
const good = { text: '{"answer": 4}' };

const rateLimited = () => Object.assign(new Error("429"), { status: 429 });
const base = { userId: "user-1", schema, system: "s", parts: [{ text: "q" }] };

describe("callJSON", () => {
  it("asks Adaption first for Aster's questions, without the notes, and falls back on invalid JSON or outages", async () => {
    for (const first of [busy(), { text: "invalid" }, good]) {
      const { deps, asked } = makeModelDeps({ gemini: [good], adaption: [first] });
      deps.models = ["gemini"];
      deps.aster = "adaption";
      const generate = vi.spyOn(deps, "generate");
      setAIDepsForTests(deps);
      const served = vi.fn();
      await expect(callJSON({ ...base, teachPrompt: "summary only", served })).resolves.toEqual({ answer: 4 });
      expect(served.mock.calls).toEqual([[first === good ? "adaption" : "gemini", false]]); // a fallback answer is credited to the fallback
      expect(asked).toEqual(first === good ? ["adaption"] : ["adaption", "gemini"]);
      expect(generate.mock.calls[0][0].parts).toEqual([{ text: "summary only" }]);
      if (first !== good) expect(generate.mock.calls[1][0].parts).toEqual(base.parts);
    }
  });

  // Breaks if a busy evening at Google stops the app again, or Adaption is used up on work Google could have done.
  it("has Adaption step in for everything else, right after the main model fails, and only then", async () => {
    for (const first of [good, busy(), outOfQuota(), { text: "not json" }]) {
      const { deps, asked } = makeModelDeps({ main: [first, first], lite: [good], adaption: [good] });
      deps.models = ["main", "lite"];
      deps.standIn = "adaption";
      setAIDepsForTests(deps);
      const generate = vi.spyOn(deps, "generate");
      await expect(callJSON(base)).resolves.toEqual({ answer: 4 });
      expect(asked.filter((m) => m !== "main")).toEqual(first === good ? [] : ["adaption"]);
      // It works things out before it writes: that is what made its answer keys right.
      expect(generate.mock.calls.every(([r]) => r.think === (r.model === "adaption"))).toBe(true);
    }
    // With no Google key at all, Adaption can run the app by itself.
    const alone = makeModelDeps({ adaption: [good] });
    alone.deps.models = [];
    alone.deps.standIn = "adaption";
    setAIDepsForTests(alone.deps);
    await expect(callJSON(base)).resolves.toEqual({ answer: 4 });
  });

  it("asks a model once, even if the settings give it two jobs", async () => {
    const { deps, asked } = makeModelDeps({ gemini: [good], both: [{ text: "invalid" }] });
    Object.assign(deps, { models: ["gemini"], aster: "both", standIn: "both" });
    setAIDepsForTests(deps);
    await expect(callJSON({ ...base, teachPrompt: "summary only" })).resolves.toEqual({ answer: 4 });
    expect(asked).toEqual(["both", "gemini"]);
  });

  // Breaks if Aster leaves a student waiting on a slow answer when the other company could already have replied.
  it("gives Adaption three seconds for one of Aster's questions, then asks Gemini as well", async () => {
    vi.useFakeTimers();
    const { deps, asked } = makeModelDeps({ gemini: [good], adaption: [good] });
    const answer = deps.generate;
    deps.models = ["gemini"];
    deps.aster = "adaption";
    deps.generate = (req) => (req.model === "adaption" ? (void asked.push("adaption"), new Promise(() => {})) : answer(req));
    setAIDepsForTests(deps);
    const reply = callJSON({ ...base, teachPrompt: "summary only", budget: aiBudget() });
    await vi.advanceTimersByTimeAsync(2_900);
    expect(asked).toEqual(["adaption"]);
    await vi.advanceTimersByTimeAsync(200);
    await expect(reply).resolves.toEqual({ answer: 4 });
    expect(asked).toEqual(["adaption", "gemini"]);
  });
  // Breaks if a crowded minute turns into an error, when the AI said it would be free again in half of one.
  it("waits for the one AI that said when to come back, once nobody else can answer", async () => {
    vi.useFakeTimers();
    const { deps, asked } = makeModelDeps({ google: [busy()], adaption: [good] }), answer = deps.generate, freeAt = Date.now() + 30_000;
    deps.models = ["google"];
    deps.standIn = "adaption";
    deps.sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    deps.generate = async (req) => {
      if (req.model === "adaption" && Date.now() < freeAt) throw Object.assign(rateLimited(), { freeAt });
      return answer(req);
    };
    setAIDepsForTests(deps);
    const phases: string[] = [], reply = callJSON({ ...base, budget: aiBudget(), report: (p) => { phases.push(p); } });
    await vi.advanceTimersByTimeAsync(29_000);
    expect(phases.at(-1)).toBe("queue");
    expect(asked).not.toContain("adaption");
    await vi.advanceTimersByTimeAsync(2_000);
    await expect(reply).resolves.toEqual({ answer: 4 });
    expect(asked.at(-1)).toBe("adaption");
  });
  it("still gives up when nobody says when to come back", async () => {
    const { deps } = makeModelDeps({ google: [busy()] });
    setAIDepsForTests(deps);
    await expect(callJSON({ ...base, budget: aiBudget() })).rejects.toMatchObject({ code: "busy" });
  });

  // Breaks if an answer another AI found wrong is shown anyway, or the check's result is forgotten once it's saved.
  it("has an answer written again when a second opinion objects, and remembers who agreed with it", async () => {
    const { deps, asked } = makeModelDeps({ main: [{ text: '{"answer": 5}' }, good], next: [good] });
    const generate = vi.spyOn(deps, "generate");
    setAIDepsForTests(deps);
    const served = vi.fn(), phases: string[] = [];
    const verify = vi.fn(async (d: { answer: number }) => (d.answer === 4 ? { checked: true, objection: null } : { checked: false, objection: "The marked answer was wrong." }));
    const opts = { ...base, cacheKey: "checked", served, verify, report: (p: string) => { phases.push(p); } };
    await expect(callJSON(opts)).resolves.toEqual({ answer: 4 });
    expect(asked).toEqual(["main", "main"]);
    expect(generate.mock.calls[1][0].system).toContain("The marked answer was wrong.");
    expect(phases).toContain("opinion");
    await expect(callJSON(opts)).resolves.toEqual({ answer: 4 });
    expect(verify).toHaveBeenCalledTimes(2);
    expect(served.mock.calls).toEqual([["main", true], ["main", true]]);
  });
  it("moves on to the next AI when the same one gets it wrong twice", async () => {
    const { deps, asked } = makeModelDeps({ main: [{ text: '{"answer": 5}' }], next: [good] });
    setAIDepsForTests(deps);
    await expect(callJSON({ ...base, verify: async (d) => ({ checked: false, objection: d.answer === 4 ? null : "Wrong." }) })).resolves.toEqual({ answer: 4 });
    expect(asked).toEqual(["main", "main", "next"]);
  });
  it("repairs map links before retrying, caches only the validated map and refuses ambiguous repairs", async () => {
    const nodes = ["one","two","three"].map(id => ({ id, name: id, summary: id, pages: [1], fromNotes: true }));
    const links = [{ source: "one", target: "two", strength: 1 }, { source: "two", target: "three", strength: 1 }];
    const map = { title: "Test", nodes, links };
    const broken = { ...map, links: [...links, links[0], { source: "three", target: "one", strength: 0.1 }] };
    const f = makeDeps([{ text: JSON.stringify(broken) }]);
    setAIDepsForTests(f.deps);
    const args = { ...base, schema: mapForNotes("[page 1]"), repair: repairMap, cacheKey: "map" };
    await expect(callJSON(args)).resolves.toEqual(map);
    expect(f.calls()).toBe(1);
    expect(await f.deps.store.cacheGet("map")).toEqual(map);
    for (const bad of [{ ...map, nodes: [...nodes, nodes[0]] }, { ...map, links: [links[0]] },
      { ...broken, nodes: nodes.map(n => ({ ...n, pages: [2] })) }]) {
      expect(args.schema.safeParse(repairMap(bad)).success).toBe(false);
    }
  });
  beforeEach(() => setAIDepsForTests(null));
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("reports actual recovery and skips generation for validated cache hits", async () => {
    const f = makeDeps([busy(), { text: "bad" }, good]);
    setAIDepsForTests(f.deps);
    const seen: string[] = [];
    const opts = { ...base, cacheKey: "progress", report: (phase: string) => { seen.push(phase); } };
    await callJSON(opts);
    expect(seen).toEqual(["cache", "generating", "busy", "checking", "correcting", "checking"]);
    seen.length = 0;
    await callJSON(opts);
    expect(seen).toEqual(["cache", "cached"]);
    expect(f.calls()).toBe(3);
  });

  it("retries once after invalid JSON", async () => {
    const f = makeDeps([{ text: "not json" }, { text: '{"answer": 4}' }]);
    setAIDepsForTests(f.deps);
    await expect(callJSON(base)).resolves.toEqual({ answer: 4 });
    expect(f.calls()).toBe(2);
  });

  it("gives up after two invalid replies", async () => {
    setAIDepsForTests(makeDeps([{ text: '{"answer":"four"}' }]).deps);
    await expect(callJSON(base)).rejects.toMatchObject({ code: "invalid" });
  });

  it("reports a safety block", async () => {
    setAIDepsForTests(makeDeps([{ text: undefined, blocked: true }]).deps);
    const err = await callJSON(base).catch((e) => e);
    expect(err).toBeInstanceOf(AIError);
    expect(err.code).toBe("blocked");
  });

  it("bounds temporary rate limit retries and applies exponential backoff with jitter", async () => {
    const f = makeDeps([rateLimited(), rateLimited()]);
    const wait = vi.spyOn(f.deps, "sleep");
    vi.spyOn(Math, "random").mockReturnValueOnce(0).mockReturnValueOnce(0.5);
    setAIDepsForTests(f.deps);
    // A per-minute limit is reported as "too many requests", not as a busy model.
    await expect(callJSON(base)).rejects.toMatchObject({ code: "rate" });
    expect(f.calls()).toBe(3);
    expect(wait.mock.calls.map(([ms]) => ms)).toEqual([500, 1500]);
    expect(f.usage.get("user-1")).toBe(1);
  });

  it("stops a guest at 50 calls a day without calling the model", async () => {
    const f = makeDeps([{ text: '{"answer":1}' }]);
    f.usage.set("guest-1", 50);
    setAIDepsForTests(f.deps);
    await expect(callJSON({ ...base, userId: "guest-1" })).rejects.toMatchObject({ code: "limit" });
    expect(f.calls()).toBe(0);
  });

  it("serves a repeated cacheKey from the cache", async () => {
    const f = makeDeps([{ text: '{"answer":7}' }]);
    setAIDepsForTests(f.deps);
    await callJSON({ ...base, cacheKey: "k1" });
    await expect(callJSON({ ...base, cacheKey: "k1" })).resolves.toEqual({ answer: 7 });
    expect(f.calls()).toBe(1);
  });

  it("does not count cache hits against the daily limit", async () => {
    const f = makeDeps([{ text: '{"answer":7}' }]);
    setAIDepsForTests(f.deps);
    await callJSON({ ...base, cacheKey: "k2" });
    await callJSON({ ...base, cacheKey: "k2" });
    expect(f.usage.get("user-1")).toBe(1);
  });

  // Breaks if a model that is out of today's quota (or busy) fails the request instead of handing it to the next model.
  it("moves on to the next model when one is out of quota or busy, without waiting", async () => {
    const f = makeModelDeps({ a: [outOfQuota()], b: [busy()], c: [good] });
    setAIDepsForTests(f.deps);
    await expect(callJSON(base)).resolves.toEqual({ answer: 4 });
    expect(f.asked).toEqual(["a", "b", "c"]);
  });

  // Breaks if students see "busy, try in a minute" when the day's allowance is really gone, or "used up" when it isn't.
  it("says today's allowance is used up only when every model is out of quota", async () => {
    const f = makeModelDeps({ a: [outOfQuota()], b: [outOfQuota()] });
    setAIDepsForTests(f.deps);
    await expect(callJSON(base)).rejects.toMatchObject({ code: "quota" });
    expect(f.asked).toEqual(["a", "b"]);
    const g = makeModelDeps({ a: [outOfQuota()], b: [busy()] });
    setAIDepsForTests(g.deps);
    await expect(callJSON(base)).rejects.toMatchObject({ code: "busy" });
  });

  // Breaks if every request keeps knocking on a model that has already run out for the day.
  it("skips a model that ran out of quota on the following requests", async () => {
    const f = makeModelDeps({ a: [outOfQuota()], b: [good] });
    setAIDepsForTests(f.deps);
    await callJSON(base);
    await callJSON(base);
    expect(f.asked).toEqual(["a", "b", "b"]);
  });

  // Breaks if one unavailable model (a 404, say) stops the request while other models could still answer.
  it("moves on when a model fails in any other way, and reports the most useful problem", async () => {
    const gone = () => Object.assign(new Error("404 model not found"), { status: 404 });
    const f = makeModelDeps({ a: [gone()], b: [good] });
    setAIDepsForTests(f.deps);
    await expect(callJSON(base)).resolves.toEqual({ answer: 4 });
    const g = makeModelDeps({ a: [outOfQuota()], b: [gone()] });
    setAIDepsForTests(g.deps);
    await expect(callJSON(base)).rejects.toMatchObject({ code: "api" });
    const h = makeModelDeps({ a: [gone()], b: [gone()] });
    setAIDepsForTests(h.deps);
    await expect(callJSON(base)).rejects.toMatchObject({ code: "api" });
  });

  it("reports the used-up allowance with its own message, as a 429", () => {
    const r = aiErrorResponse(new AIError("quota"));
    expect(r.status).toBe(429);
    expect(r.body.error).toMatch(/used up/i);
  });

  it("regenerates oversized content with field-specific feedback without copying raw output", async () => {
    const f = makeDeps([{ text: '{"note":"private student answer + 1"}' }, { text: '{"note":"x^2 + 1"}' }]);
    const spy = vi.spyOn(f.deps, "generate");
    setAIDepsForTests(f.deps);
    const out = await callJSON({ ...base, schema: z.object({ note: z.string().max(12) }) });
    expect(out.note).toBe("x^2 + 1");
    const retry = spy.mock.calls[1][0];
    expect(retry.system).toContain("note:");
    expect(retry.system).toContain("12");
    expect(retry.system).not.toContain("private student");
    expect(retry.parts).toEqual(base.parts);
  });

  it("replaces invalid cached questions and never saves a semantically bad response", async () => {
    const option = (text: string, correct: boolean) => ({ text, correct, misconceptionTag: "", misconception: "" });
    const main = { prompt: "1+2?", explanation: "Sum.", options: [option("3", true), option("2", false), option("4", false)] };
    const valid = { main, followUp: { ...main, prompt: "5-2?" } };
    const bad = { ...valid, main: { ...main, options: main.options.map((o) => ({ ...o, correct: false })) } };
    const f = makeDeps([bad, valid].map((v) => ({ text: JSON.stringify(v) })));
    await f.deps.store.cacheSet("diag", bad, 1);
    const write = vi.spyOn(f.deps.store, "cacheSet");
    const requests = vi.spyOn(f.deps, "generate");
    setAIDepsForTests(f.deps);
    const args = { ...base, schema: DiagnosticSchema, cacheKey: "diag" };
    await expect(callJSON(args)).resolves.toEqual(valid);
    await expect(callJSON(args)).resolves.toEqual(valid);
    expect(f.calls()).toBe(2);
    expect(requests.mock.calls[1][0].system).toContain("main.options: Mark exactly one");
    expect(write).toHaveBeenCalledExactlyOnceWith("diag", valid, 168);
  });

  it("never caches a failed regeneration and passes correction instructions to a fallback", async () => {
    const invalid = { text: "no JSON" };
    const f = makeModelDeps({ a: [invalid], b: [invalid] });
    const write = vi.spyOn(f.deps.store, "cacheSet");
    const requests = vi.spyOn(f.deps, "generate");
    setAIDepsForTests(f.deps);
    await expect(callJSON({ ...base, cacheKey: "broken" })).rejects.toMatchObject({ code: "invalid" });
    expect(f.asked).toEqual(["a", "a", "b", "b"]);
    expect(requests.mock.calls[2][0].system).toContain("valid JSON");
    expect(write).not.toHaveBeenCalled();
  });

  it("aborts a hanging model and falls back even if the transport ignores the abort", async () => {
    vi.useFakeTimers();
    const f = makeModelDeps({ a: [good], b: [good] });
    const requests = vi.spyOn(f.deps, "generate").mockImplementationOnce(() => new Promise(() => {}));
    setAIDepsForTests(f.deps);
    const result = callJSON(base);
    await vi.advanceTimersByTimeAsync(40_000);
    await expect(result).resolves.toEqual({ answer: 4 });
    expect(requests.mock.calls[0][0].signal.aborted).toBe(true);
    expect(f.asked).toEqual(["b"]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("never starts another model after the shared deadline expires", async () => {
    vi.useFakeTimers();
    const f = makeModelDeps({ a: [good], b: [good] });
    const requests = vi.spyOn(f.deps, "generate").mockImplementationOnce(() => new Promise(() => {}));
    setAIDepsForTests(f.deps);
    const budget = aiBudget(undefined, true);
    vi.advanceTimersByTime(269_000);
    const result = expect(callJSON({ ...base, budget })).rejects.toMatchObject({ code: "timeout" });
    await vi.advanceTimersByTimeAsync(1_000);
    await result;
    expect(requests).toHaveBeenCalledOnce();
    expect(requests.mock.calls[0][0].timeoutMs).toBe(1_000);
  });

  it("does not start backoff if the delay alone would exceed the remaining budget", async () => {
    vi.useFakeTimers();
    const f = makeDeps([busy(), good]);
    const sleep = vi.spyOn(f.deps, "sleep");
    setAIDepsForTests(f.deps);
    const budget = { ...aiBudget(), deadline: Date.now() + 100 };
    await expect(callJSON({ ...base, budget })).rejects.toMatchObject({ code: "busy" });
    expect(sleep).not.toHaveBeenCalled();
    expect(f.calls()).toBe(1);
  });

  it("stops on blocked responses even when other models are available", async () => {
    const f = makeModelDeps({ a: [{ text: undefined, blocked: true }], b: [good] });
    setAIDepsForTests(f.deps);
    await expect(callJSON(base)).rejects.toMatchObject({ code: "blocked" });
    expect(f.asked).toEqual(["a"]);
  });

  it("propagates cancellation to the model and never calls a fallback", async () => {
    vi.useFakeTimers();
    const controller = new AbortController();
    const f = makeModelDeps({ a: [good], b: [good] });
    const requests = vi.spyOn(f.deps, "generate").mockImplementationOnce(() => new Promise(() => {}));
    setAIDepsForTests(f.deps);
    const result = callJSON({ ...base, budget: aiBudget(controller.signal) });
    await vi.advanceTimersByTimeAsync(1);
    controller.abort();
    await expect(result).rejects.toMatchObject({ code: "cancelled" });
    expect(requests).toHaveBeenCalledOnce();
    expect(requests.mock.calls[0][0].signal.aborted).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("backs off only temporary failures and never retries a spent or missing model", async () => {
    const f = makeModelDeps({ a: [outOfQuota()], b: [busy(), good], c: [Object.assign(new Error(), { status: 404 })] });
    setAIDepsForTests(f.deps);
    await expect(callJSON(base)).resolves.toEqual({ answer: 4 });
    expect(f.asked).toEqual(["a", "b", "c", "b"]);
  });

  it("prefers a responsive fallback after a timeout and restores normal order when it recovers", async () => {
    vi.useFakeTimers();
    const f = makeModelDeps({ a: [Object.assign(new Error(), { status: 504 }), good], b: [good] });
    setAIDepsForTests(f.deps);
    await callJSON(base);
    await callJSON(base);
    expect(f.asked).toEqual(["a", "b", "b"]);
    vi.advanceTimersByTime(300_000);
    await callJSON(base);
    expect(f.asked.at(-1)).toBe("a");
  });

  it("keeps a cooling model available if the alternatives fail", async () => {
    const f = makeModelDeps({ a: [busy(), good], b: [good, outOfQuota()] });
    setAIDepsForTests(f.deps);
    await callJSON(base);
    await callJSON(base);
    expect(f.asked).toEqual(["a", "b", "b", "a"]);
  });

  it("prioritises a brief 503 over a timed-out model during retries", async () => {
    const f = makeModelDeps({ slow: [Object.assign(new Error(), { status: 504 })], busy: [busy(), good] });
    setAIDepsForTests(f.deps);
    await callJSON(base);
    expect(f.asked).toEqual(["slow", "busy", "busy"]);
  });

  it("does not spend quota or retry while all models are on cooldown", async () => {
    vi.useFakeTimers();
    const f = makeModelDeps({ a: [outOfQuota(), good] });
    setAIDepsForTests(f.deps);
    await expect(callJSON(base)).rejects.toMatchObject({ code: "quota" });
    await expect(callJSON(base)).rejects.toMatchObject({ code: "quota" });
    expect(f.asked).toEqual(["a"]);
    vi.advanceTimersByTime(3_600_000);
    await expect(callJSON(base)).resolves.toEqual({ answer: 4 });
  });

  describe("when a model is slow", () => {
    /** Each model answers after its own number of milliseconds, or never. */
    function timed(times: Record<string, number | null>) {
      const asked: [string, number][] = [], stopped: string[] = [], start = Date.now(), base = makeDeps([]);
      const deps: AIDeps = {
        ...base.deps,
        models: Object.keys(times),
        generate: ({ model, signal }) => new Promise((resolve, reject) => {
          asked.push([model, Date.now() - start]);
          const wait = times[model], timer = wait === null ? undefined : setTimeout(() => resolve({ text: `{"answer":${Object.keys(times).indexOf(model)}}` }), wait);
          signal.addEventListener("abort", () => { clearTimeout(timer); stopped.push(model); reject(new DOMException("stopped", "AbortError")); }, { once: true });
        }),
      };
      return { deps, asked, stopped, usage: base.usage };
    }
    beforeEach(() => void vi.useFakeTimers());

    // Breaks if a student waits out one stuck model before the next is even asked.
    it("asks the next one while the first is still thinking, and takes whichever answers first", async () => {
      const f = timed({ a: null, b: 2_000 }), seen: string[] = [];
      setAIDepsForTests(f.deps);
      const start = Date.now(), result = callJSON({ ...base, report: (phase: string) => void seen.push(phase) });
      await vi.advanceTimersByTimeAsync(8_000);
      await expect(result).resolves.toEqual({ answer: 1 });
      expect(f.asked).toEqual([["a", 0], ["b", 6_000]]);
      expect(f.stopped).toEqual(["a"]);
      expect(seen).toEqual(["generating", "slow", "checking"]);
      expect(Date.now() - start).toBe(8_000);
      expect(f.usage.get("user-1")).toBe(1); // still one question for the student's daily limit
      expect(vi.getTimerCount()).toBe(0);
    });

    // Breaks if an answer that is nearly there is thrown away to start again somewhere else.
    it("keeps a slow answer that arrives before the next one's", async () => {
      const f = timed({ a: 17_000, b: 30_000, c: 30_000 });
      setAIDepsForTests(f.deps);
      const result = callJSON(base);
      await vi.advanceTimersByTimeAsync(17_000);
      await expect(result).resolves.toEqual({ answer: 0 });
      expect(f.asked).toEqual([["a", 0], ["b", 6_000], ["c", 12_000]]);
      expect(f.stopped).toEqual(["b", "c"]);
    });

    it("starts with the quicker one next time", async () => {
      const f = timed({ a: null, b: 1_000 });
      setAIDepsForTests(f.deps);
      const first = callJSON(base);
      await vi.advanceTimersByTimeAsync(7_000);
      await first;
      const second = callJSON(base);
      await vi.advanceTimersByTimeAsync(1_000);
      await second;
      expect(f.asked.map(([m]) => m)).toEqual(["a", "b", "b"]);
    });

    it("gives a map more time before asking twice, and stops everyone at the limit", async () => {
      const f = timed({ a: null, b: null });
      setAIDepsForTests(f.deps);
      const result = expect(callJSON({ ...base, budget: aiBudget(undefined, true) })).rejects.toMatchObject({ code: "timeout" });
      await vi.advanceTimersByTimeAsync(100_000);
      await result;
      expect(f.asked[1]).toEqual(["b", 16_000]);
      expect(f.stopped).toContain("a");
      expect(vi.getTimerCount()).toBe(0);
    });
  });

  it("tries a little longer when there are more models to ask", async () => {
    const f = makeModelDeps(Object.fromEntries(["a", "b", "c", "d", "e", "f"].map((m) => [m, [busy()]])));
    setAIDepsForTests(f.deps);
    await expect(callJSON(base)).rejects.toMatchObject({ code: "busy" });
    expect(f.asked).toEqual(["a", "b", "c", "d", "e", "f", "a", "b", "c", "d"]);
  });
});
