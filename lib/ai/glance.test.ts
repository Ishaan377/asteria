import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { glance } from "./glance";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminSupabase: () => ({}) }));

const fetchMock = vi.fn<typeof fetch>();
const says = (content: string) => fetchMock.mockImplementation(async () => Response.json({ choices: [{ finish_reason: "stop", message: { content } }] }));
const ask = (userId: string) => glance({ userId, concept: "Ohm's law", said: "More resistance means more current.", asked: "What does resistance do?" });

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock.mockReset());
  vi.stubEnv("ADAPTION_API_KEY", "fake-secret");
  vi.stubEnv("ADAPTION_MODEL", "quick");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("sends the concept, his question and their words, and brings back one word", async () => {
  says('{"mood":"puzzled"}');
  await expect(ask("a")).resolves.toBe("puzzled");
  const sent = JSON.parse(String(fetchMock.mock.calls[0][1]!.body)).messages[1].content[0].text;
  for (const part of ["Ohm's law", "What does resistance do?", "More resistance means more current."]) expect(sent).toContain(part);
});

// Breaks if a decoration can get in a student's way: he should keep listening, never show an error.
it("is silent when Adaption is missing, down or makes no sense", async () => {
  says('{"mood":"furious"}');
  await expect(ask("b")).resolves.toBeNull();
  fetchMock.mockImplementation(async () => { throw new TypeError("offline"); });
  await expect(ask("b")).resolves.toBeNull();
  vi.stubEnv("ADAPTION_API_KEY", "");
  fetchMock.mockClear();
  await expect(ask("b")).resolves.toBeNull();
  expect(fetchMock).not.toHaveBeenCalled();
});

it("stops at ten looks a minute for one student, without affecting anyone else", async () => {
  says('{"mood":"got it"}');
  const looks = [];
  for (let i = 0; i < 12; i++) looks.push(await ask("c"));
  expect(looks.filter(Boolean)).toHaveLength(10);
  await expect(ask("d")).resolves.toBe("got it");
});
