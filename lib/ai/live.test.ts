import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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
  it("keeps Adaption optional, requests JSON and respects refusals", async () => {
    vi.stubEnv("ADAPTION_MODEL", "test-model");
    vi.stubEnv("ADAPTION_API_KEY", "");
    expect(liveDeps().teachModel).toBeUndefined();
    vi.stubEnv("ADAPTION_API_KEY", "fake-secret");
    const deps = liveDeps();
    const req = { ...request, model: deps.teachModel!, parts: [{ text: "sample" }] };
    fetchMock.mockResolvedValueOnce(Response.json({ choices: [{ finish_reason: "stop", message: { content: '{"reply":"Why?"}' } }] }));
    expect((await deps.generate(req)).text).toBe('{"reply":"Why?"}');
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.prod.adaptionlabs.ai/api/v1/chat/completions");
    expect(init?.headers).toMatchObject({ Authorization: "Bearer fake-secret" });
    expect(JSON.parse(String(init?.body))).toMatchObject({ model: "test-model", store: false, response_format: { type: "json_object" } });
    fetchMock.mockResolvedValueOnce(Response.json({ choices: [{ finish_reason: "content_filter" }] }));
    expect((await deps.generate(req)).blocked).toBe(true);
  });
  beforeEach(() => {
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
