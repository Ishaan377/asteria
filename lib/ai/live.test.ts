import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { forgetLimitsForTests, roomForExtras } from "./adaption";
import { liveDeps } from "./live";
import type { GenerateRequest } from "./client";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminSupabase: () => ({}) }));

// Exercise the installed Gemini SDK and intercept the network boundary, including its retry logic.
describe("Gemini transport", () => {
  const request: GenerateRequest = {
    model: "gemini-test", system: "Transcribe", parts: [{ image: { mediaType: "image/png", base64: "YWJj" } }],
    jsonSchema: { type: "object" }, timeoutMs: 40_000, signal: new AbortController().signal,
  };
  const fetchMock = vi.fn<typeof fetch>();
  it("keeps Adaption optional, asks it to store nothing, sends the exact format and respects refusals", async () => {
    vi.stubEnv("ADAPTION_MODEL", "test-model");
    vi.stubEnv("ADAPTION_API_KEY", "");
    expect(liveDeps()).toMatchObject({ aster: undefined, standIn: undefined });
    vi.stubEnv("ADAPTION_API_KEY", "fake-secret");
    const deps = liveDeps(), reply = (body: unknown, init?: ResponseInit) => fetchMock.mockResolvedValueOnce(Response.json(body, init));
    const jsonSchema = { type: "object", properties: { mood: { type: "string" }, reply: { type: "string" } }, required: ["reply"] };
    const req = { ...request, model: deps.aster!, jsonSchema, parts: [...request.parts, { text: "sample" }] };
    reply({ choices: [{ finish_reason: "stop", message: { content: '{"reply":"Why?"}' } }] });
    expect((await deps.generate(req)).text).toBe('{"reply":"Why?"}');
    const [url, init] = fetchMock.mock.calls[0], body = JSON.parse(String(init?.body));
    expect(url).toBe("https://api.prod.adaptionlabs.ai/api/v1/chat/completions");
    expect(init?.headers).toMatchObject({ Authorization: "Bearer fake-secret" });
    expect(body).toMatchObject({ model: "test-model", store: false, reasoning_effort: "none", response_format: { type: "json_schema" } });
    // Its strict format refuses optional fields, and without this Aster would lose his moods.
    expect(body.response_format.json_schema.schema).toMatchObject({ required: ["mood", "reply"], additionalProperties: false });
    expect(body.messages[1].content[0]).toEqual({ type: "image_url", image_url: { url: "data:image/png;base64,YWJj" } });
    reply({ choices: [{ finish_reason: "content_filter" }] });
    expect((await deps.generate(req)).blocked).toBe(true);
    reply({}, { status: 402 });
    await expect(deps.generate(req)).rejects.toMatchObject({ daily: true }); // no credits left: don't ask on every request
    reply({}, { status: 503 });
    await expect(deps.generate(req)).rejects.toMatchObject({ status: 503 });
  });

  // Breaks if Aster's live reactions eat the last requests of a busy minute, and a real answer is refused because of them.
  it("keeps the end of a busy minute for answers students are waiting for", async () => {
    vi.stubEnv("ADAPTION_MODEL", "test-model");
    vi.stubEnv("ADAPTION_API_KEY", "fake-secret");
    const deps = liveDeps(), later = Math.floor(Date.now() / 1000) + 30;
    for (const [remaining, room] of [[20, true], [3, false]] as const) {
      fetchMock.mockResolvedValueOnce(Response.json({ choices: [] }, { headers: { "x-ratelimit-remaining": String(remaining), "x-ratelimit-reset": String(later) } }));
      await deps.generate({ ...request, model: deps.aster! });
      expect(roomForExtras()).toBe(room);
    }
    expect(roomForExtras((later + 1) * 1000)).toBe(true);
  });

  // Breaks if every request in a crowded minute first waits to be refused by Adaption, once for each of its models.
  it("stops asking Adaption for as long as it says to wait, all of it or only the model that is crowded", async () => {
    vi.stubEnv("ADAPTION_API_KEY", "fake-secret");
    const deps = liveDeps(), ask = (model: string) => deps.generate({ ...request, model }), refuse = (headers: Record<string, string>) => fetchMock.mockImplementation(async () => Response.json({}, { status: 429, headers }));
    // One crowded model: the others still answer.
    refuse({ "retry-after": "60", "x-ratelimit-remaining": "18", "x-ratelimit-reset": String(Date.now() / 1000 + 30) });
    for (let i = 0; i < 2; i++) await expect(ask(deps.aster!)).rejects.toMatchObject({ status: 429, freeAt: expect.any(Number) });
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(roomForExtras()).toBe(true);
    // The account's requests for this minute are gone: nobody answers.
    refuse({ "retry-after": "30", "x-ratelimit-remaining": "0", "x-ratelimit-reset": String(Date.now() / 1000 + 30) });
    for (const model of [deps.standIn!, deps.standIn!, "adaption:another"]) await expect(ask(model)).rejects.toMatchObject({ status: 429 });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(roomForExtras()).toBe(false);
    expect(roomForExtras(Date.now() + 31_000)).toBe(true);
  });
  beforeEach(() => {
    forgetLimitsForTests();
    vi.stubEnv("GEMINI_API_KEY", "test-only");
    vi.stubGlobal("fetch", fetchMock.mockReset());
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("forwards the actual image and deadline, letting callJSON own all retries", async () => {
    fetchMock.mockImplementation(async () => Response.json({ error: { code: 503, message: "busy" } }, { status: 503 }));
    await expect(liveDeps().generate(request)).rejects.toMatchObject({ status: 503 });
    expect(fetchMock).toHaveBeenCalledOnce();
    const init = fetchMock.mock.calls[0][1]!;
    expect(new Headers(init.headers).get("x-server-timeout")).toBe("40");
    expect(JSON.parse(String(init.body)).contents[0].parts[0]).toEqual({ inlineData: { mimeType: "image/png", data: "YWJj" } });
  });

  // Breaks if the strict format goes back to Gemini, which refuses it ("too many states for serving"), or if Adaption
  // loses the limits it does keep to and starts returning lessons with too few options again.
  it("sends Gemini the answer format without length, count or range limits, and Adaption the whole of it", async () => {
    vi.stubEnv("ADAPTION_MODEL", "test-model");
    vi.stubEnv("ADAPTION_API_KEY", "fake-secret");
    const deps = liveDeps(), jsonSchema = z.toJSONSchema(z.object({ note: z.string().max(5), answer: z.number().int().max(10), list: z.array(z.string()).min(3) }), { target: "draft-7" });
    fetchMock.mockImplementation(async () => Response.json({ candidates: [], choices: [] }));
    await deps.generate({ ...request, jsonSchema });
    await deps.generate({ ...request, jsonSchema, model: deps.aster! });
    const [gemini, adaption] = fetchMock.mock.calls.map(([, init]) => String(init?.body));
    for (const k of ["maxLength", "maximum", "minItems"]) {
      expect(gemini).not.toContain(`"${k}"`);
      expect(adaption).toContain(`"${k}"`);
    }
    expect(gemini).toContain('"note"');
  });

  // Breaks if the last seconds of a request are spent on calls Google always refuses ("Minimum allowed deadline is 10s").
  it("never asks Google for less than the ten seconds it allows", async () => {
    fetchMock.mockImplementation(async () => Response.json({ error: { code: 503, message: "busy" } }, { status: 503 }));
    await liveDeps().generate({ ...request, timeoutMs: 2_000 }).catch(() => {});
    expect(new Headers(fetchMock.mock.calls[0][1]!.headers).get("x-server-timeout")).toBe("10");
  });

  it("passes cancellation through the SDK to the HTTP request", async () => {
    const controller = new AbortController();
    fetchMock.mockImplementation(async (_, init) => {
      expect(init?.signal?.aborted).toBe(false);
      controller.abort();
      expect(init?.signal?.aborted).toBe(true);
      throw new DOMException("Cancelled", "AbortError");
    });
    await expect(liveDeps().generate({ ...request, signal: controller.signal })).rejects.toMatchObject({ name: "AbortError" });
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("distinguishes daily quota responses from brief rate limits", async () => {
    for (const kind of ["PerDay", "PerMinute"]) {
      const error = { code: 429, message: "limit", details: [{ violations: [{ quotaId: "GenerateRequests" + kind }] }] };
      fetchMock.mockResolvedValueOnce(Response.json({ error }, { status: 429 }));
      const failure = await liveDeps().generate(request).catch((e) => e);
      expect(failure.status).toBe(429);
      expect(Boolean(failure.daily)).toBe(kind === "PerDay");
    }
  });
});
