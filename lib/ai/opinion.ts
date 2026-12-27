import "server-only";
import { z } from "zod";
import { tidyMCQ, type MCQ } from "@/lib/rootcause/mcq";
import { ADAPTION, asterModel, roomForExtras } from "./adaption";
import { liveDeps } from "./live";
import { FLAW_CHECK_SYSTEM, flawText, QUESTIONS_SYSTEM, questionsText } from "./prompts/opinion";

/**
 * A second opinion on what an AI wrote for a student. Another company's model solves each question without being told
 * which answer was marked, and a third settles any disagreement. In our own trial, models answering in a hurry got 3
 * answer keys in 34 wrong, and all three had passed the format checks (docs/ADAPTION.md).
 */

/** `checked`: another AI worked it out and agrees. `objection`: what to do differently, for whoever writes it again. */
export type Opinion = { checked: boolean; objection: string | null };
const NO_OPINION: Opinion = { checked: false, objection: null };

/** Asked in this order, leaving out the one that wrote it. All from different families, so they rarely share a mistake. */
const CHECKERS = ["qwen4-35b-a3b", "deepseek-v4.1-flash-1017", "glm-5.2"];
const checkersFor = (writer: string) => CHECKERS.map((id) => ADAPTION + id).filter((id) => id !== writer);
/** Long enough for a dozen questions. After that the student has waited enough. */
const PATIENCE = 9_000;

async function ask<T>(model: string, schema: z.ZodType<T>, system: string, text: string, signal?: AbortSignal): Promise<T | null> {
  const limit = AbortSignal.timeout(PATIENCE);
  try {
    const reply = await liveDeps().generate({
      model, system, parts: [{ text }], jsonSchema: z.toJSONSchema(schema, { target: "draft-7" }), timeoutMs: PATIENCE,
      signal: signal ? AbortSignal.any([signal, limit]) : limit,
    });
    return schema.parse(JSON.parse(reply.text ?? "null"));
  } catch {
    return null;
  }
}

/** What a checker makes of one item: it agrees, it doesn't, or it has seen something that settles it. */
type Verdict = "agrees" | "doubts" | "refuses";
/**
 * Whether an item survives. One AI's word against another's settles nothing, so an item in doubt goes to a third.
 * With nobody left to ask, a stand-in's work is refused and Google's is kept.
 */
async function judge<I>(items: I[], writer: string, look: (model: string, items: I[]) => Promise<Verdict[] | null>, objection: string): Promise<Opinion> {
  // In a crowded minute the last requests are for writing answers. These go out unchecked, and without the mark that says so.
  if (!asterModel(process.env) || !roomForExtras()) return NO_OPINION;
  const [first, third] = checkersFor(writer);
  const seen = await look(first, items);
  if (!seen) return NO_OPINION;
  if (seen.includes("refuses")) return { checked: false, objection };
  const doubted = items.filter((_, i) => seen[i] === "doubts");
  if (!doubted.length) return { checked: true, objection: null };
  const settled = await look(third, doubted);
  if (!settled) return writer.startsWith(ADAPTION) ? { checked: false, objection } : NO_OPINION;
  return settled.every((v) => v === "agrees") ? { checked: true, objection: null } : { checked: false, objection };
}

const Answers = (n: number) => z.object({ checks: z.array(z.object({ work: z.string().max(400), answer: z.enum(["A", "B", "C", "D", "none", "several"]) })).length(n) });

export function checkQuestions(questions: MCQ[], writer: string, signal?: AbortSignal): Promise<Opinion> {
  // Writers like to put the right answer first, which would give it away.
  const mixed = questions.map((q) => tidyMCQ(q, "opinion")).filter((q) => q !== null);
  return judge(mixed, writer, async (model, items) => {
    const out = await ask(model, Answers(items.length), QUESTIONS_SYSTEM, questionsText(items), signal);
    // Two right answers written differently, like 2/6 and 1/3, are what the others tend to miss. Whoever finds them is
    // believed: in our trials that was right every time, and once a third AI had overruled it (docs/ADAPTION.md).
    return out && items.map((q, i): Verdict => (out.checks[i].answer === "several" ? "refuses" : out.checks[i].answer === "ABCD"[q.options.findIndex((o) => o.correct)] ? "agrees" : "doubts"));
  }, "A question's marked answer was wrong, or more than one option was right. Write new questions, and work each answer out in full before you mark it.");
}

const FirstWrong = z.object({ work: z.string().max(1200), firstWrong: z.number().int().min(0).max(8) });

export function checkFlaw(round: { problem: string; steps: { text: string; flawed: boolean }[] }, writer: string, signal?: AbortSignal): Promise<Opinion> {
  const planted = round.steps.findIndex((s) => s.flawed) + 1;
  return judge([round], writer, async (model) => {
    const out = await ask(model, FirstWrong, FLAW_CHECK_SYSTEM, flawText(round.problem, round.steps), signal);
    return out && [out.firstWrong === planted ? "agrees" : "doubts"];
  }, "The step marked as the mistake was not the first wrong one, or was not wrong at all. Write a new problem, and check every step before and at the mistake.");
}
