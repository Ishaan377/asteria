import type { z } from "zod";
import { DiagnosticSchema, type MCQOut } from "@/lib/ai/schemas";

/** The questions asked on one map with their right answers, by concept and round. Kept on the server beside the saved questions themselves. */
export type Asked = Record<string, string[]>;
export const roundKey = (nodeId: string, round: number) => `${nodeId}:${round}`;
const right = (q: MCQOut) => q.options.find((o) => o.correct)?.text ?? "";
export const noted = (q: MCQOut) => `${q.prompt} [answer: ${right(q)}]`;
const NOTED = /^([\s\S]*) \[answer: ([\s\S]*)\]$/, split = (line: string) => { const [, prompt = line, answer = ""] = NOTED.exec(line) ?? []; return { prompt, answer }; };

const plain = (s: string) => s.toLowerCase().replace(/[\s.,:;?!()]/g, "");
/** The same numbers in the same order are the same question, however it is worded. One number alone says too little. */
const figures = (s: string) => { const n = s.match(/\d+(?:\.\d+)?/g) ?? []; return n.length > 1 ? n.join(" ") : null; };
const NUMBER = /^[-–−]?\d+(?:[./]\d+)?$/;

/** Reads what was saved. Anything unreadable counts as nothing asked. */
export function readAsked(saved: unknown): Asked {
  if (typeof saved !== "object" || saved === null || Array.isArray(saved)) return {};
  return Object.fromEntries(Object.entries(saved).filter((e): e is [string, string[]] => Array.isArray(e[1]) && e[1].every((q) => typeof q === "string")));
}
/**
 * Everything asked anywhere else on the map: notes on one page often cover two concepts, and an AI then writes the same
 * question for both. A reload in the middle of a round must still be able to show that round's own questions.
 */
export const askedBefore = (asked: Asked, now: string) => Object.entries(asked).filter(([key]) => key !== now).flatMap(([, q]) => q).slice(-24);

/**
 * Left to itself, an AI writes the same question about the same concept again, and a retest would prove nothing.
 * It also likes the same answer: in one trial, all six slopes came out as 2.
 */
export function newQuestions(before: string[]) {
  const old = before.map(split), seen = new Set(old.map((o) => plain(o.prompt))), used = new Set(old.map((o) => figures(o.prompt)).filter((f) => f !== null)), answers = new Set(old.map((o) => o.answer).filter((a) => NUMBER.test(a)));
  const repeated = (p: string) => { const f = figures(p); return seen.has(plain(p)) || (f !== null && used.has(f)); };
  return DiagnosticSchema
    .refine((d: z.infer<typeof DiagnosticSchema>) => ![d.main.prompt, d.followUp.prompt].some(repeated), "The student has already answered one of these. Write different questions, with other numbers and another setting.")
    .refine((d) => { const [a, b] = [right(d.main), right(d.followUp)]; return !(NUMBER.test(a) && a === b) && !answers.has(a) && !answers.has(b); }, "Choose numbers that give a right answer this student hasn't had yet, and a different one for each question.");
}
