import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MCQ } from "@/lib/rootcause/mcq";
import { forgetLimitsForTests } from "./adaption";
import { checkFlaw, checkQuestions } from "./opinion";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminSupabase: () => ({}) }));

const q = (prompt: string, right: string, ...wrong: string[]): MCQ => ({
  prompt, explanation: `Because ${right}, a dead giveaway.`,
  options: [right, ...wrong].map((text, i) => ({ text, correct: i === 0, misconceptionTag: i ? "secret-tag" : "", misconception: i ? "Mixes it up." : "" })),
});
const SUM = q("What is 2 + 2?", "4", "3", "5", "22"), AREA = q("What is the area of a 3 by 5 rectangle?", "15", "8", "16", "35");
const GOOGLE = "gemini-3.8-flash", STAND_IN = "adaption:qwen";

type Asked = { model: string; text: string; count: number };
let asked: Asked[] = [];
const fetchMock = vi.fn<typeof fetch>();
/** Each checker answers with the text of the option it believes in, "none", or fails with null. */
function checkers(...say: ((text: string) => string[] | null)[]) {
  fetchMock.mockImplementation(async (_, init) => {
    const body = JSON.parse(String(init!.body)), text: string = body.messages[1].content[0].text, turn = asked.length;
    const believes = say[Math.min(turn, say.length - 1)](text);
    asked.push({ model: body.model, text, count: (text.match(/^Question \d/gm) ?? []).length });
    if (!believes) return Response.json({}, { status: 503 });
    const letters = believes.map((b, i) => (b === "none" || b === "several" ? b : new RegExp(`^([A-D])\\. ${b}$`, "m").exec(text.split(/^Question \d+: /m)[i + 1])![1]));
    return Response.json({ choices: [{ finish_reason: "stop", message: { content: JSON.stringify({ checks: letters.map((answer) => ({ work: "worked", answer })) }) } }] });
  });
}

beforeEach(() => {
  asked = [];
  forgetLimitsForTests();
  vi.stubGlobal("fetch", fetchMock.mockReset());
  vi.stubEnv("ADAPTION_API_KEY", "fake-secret");
  vi.stubEnv("ADAPTION_MODEL", "qwen");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("a second opinion on questions", () => {
  // Breaks if the checker is shown the answer: it would only ever agree.
  it("solves them without being told which answer is marked, or why", async () => {
    checkers(() => ["4", "15"]);
    await expect(checkQuestions([SUM, AREA], GOOGLE)).resolves.toEqual({ checked: true, objection: null });
    expect(asked).toHaveLength(1);
    expect(asked[0].text).not.toMatch(/giveaway|secret-tag|correct|Mixes/);
    // The writer put both right answers first. The checker must not see them there.
    expect(asked[0].text).not.toMatch(/A\. 4\n[\s\S]*A\. 15\n/);
  });

  // Breaks if a question with no right answer reaches a student, as one of ours did in the trial.
  it("asks a third AI about the one in doubt, and sends it back if that one disagrees too", async () => {
    checkers(() => ["4", "none"], () => ["none"]);
    const { checked, objection } = await checkQuestions([SUM, AREA], GOOGLE);
    expect(checked).toBe(false);
    expect(objection).toMatch(/marked answer was wrong/);
    expect(asked.map((a) => a.count)).toEqual([2, 1]);
    expect(asked[1].model).not.toBe(asked[0].model);
  });
  it("keeps the question when the third AI sides with its writer", async () => {
    checkers(() => ["4", "8"], () => ["15"]);
    await expect(checkQuestions([SUM, AREA], GOOGLE)).resolves.toEqual({ checked: true, objection: null });
  });

  // Breaks if a third AI can overrule one that has found two right answers, as happened with 2/6 and 1/3.
  it("believes a checker that found two right answers, without asking anyone else", async () => {
    checkers(() => ["4", "several"], () => ["15"]);
    const { checked, objection } = await checkQuestions([SUM, AREA], GOOGLE);
    expect(checked).toBe(false);
    expect(objection).toMatch(/more than one option was right/);
    expect(asked).toHaveLength(1);
  });

  // Breaks if a model marks its own homework.
  it("never asks the model that wrote it", async () => {
    checkers(() => ["none"]);
    await checkQuestions([SUM], GOOGLE);
    const usual = asked.map((a) => a.model);
    asked = [];
    await checkQuestions([SUM], "adaption:" + usual[0]);
    expect(asked.map((a) => a.model)).not.toContain(usual[0]);
  });

  // Breaks if the check becomes one more thing that can stop a lesson, or a stand-in's doubtful work slips through unchecked.
  it("leaves the last requests of a crowded minute for writing answers", async () => {
    fetchMock.mockImplementation(async () => Response.json({ choices: [] }, { headers: { "x-ratelimit-remaining": "3", "x-ratelimit-reset": String(Date.now() / 1000 + 30) } }));
    await checkQuestions([SUM], GOOGLE);
    fetchMock.mockClear();
    for (const writer of [GOOGLE, STAND_IN]) await expect(checkQuestions([SUM], writer)).resolves.toEqual({ checked: false, objection: null });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("says nothing when it can't be asked, but refuses a stand-in's work it couldn't settle", async () => {
    checkers(() => null);
    await expect(checkQuestions([SUM], GOOGLE)).resolves.toEqual({ checked: false, objection: null });
    asked = [];
    checkers(() => ["3"], () => null);
    await expect(checkQuestions([SUM], GOOGLE)).resolves.toEqual({ checked: false, objection: null });
    asked = [];
    expect((await checkQuestions([SUM], STAND_IN)).objection).toBeTruthy();
    vi.stubEnv("ADAPTION_API_KEY", "");
    fetchMock.mockClear();
    await expect(checkQuestions([SUM], GOOGLE)).resolves.toEqual({ checked: false, objection: null });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("a second opinion on a planted mistake", () => {
  const steps = ["2x + 6 = 10", "2x = 16", "x = 8", "So x is 8."].map((text, i) => ({ text, flawed: i === 1 }));
  const finds = (...first: number[]) => fetchMock.mockImplementation(async () => Response.json({ choices: [{ finish_reason: "stop", message: { content: JSON.stringify({ work: "checked", firstWrong: first.length > 1 ? first.shift() : first[0] }) } }] }));
  it("accepts it only if the first wrong step is the one that was marked", async () => {
    finds(2);
    await expect(checkFlaw({ problem: "Solve 2x + 6 = 10", steps }, STAND_IN)).resolves.toEqual({ checked: true, objection: null });
    finds(0, 0);
    expect((await checkFlaw({ problem: "Solve 2x + 6 = 10", steps }, STAND_IN)).objection).toMatch(/not the first wrong one/);
    // The checker is told the steps, never which one was marked.
    expect(String(fetchMock.mock.calls[0][1]!.body)).not.toMatch(/flawed/);
  });
});
