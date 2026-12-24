import { setMaths } from "@/lib/maths";

// Asked for in every prompt that names a mix-up, and in the sample too, so they all read the same way on screen.
export const MIX_UP_STYLE = `Write each misconception as one short sentence that starts with a verb and has no subject, such as "Adds the two resistances as if they were in series." or "Thinks a flat line means steady motion." Never write "the student".`;
export const MATHS_STYLE = "Write maths as plain text: x^2, sqrt(x), a/b, and × for times.";

/** "The student believes that…" is an odd thing to read when you are the student. */
export function mixUp(text: string): string {
  const t = setMaths(text).trim().replace(/^(?:(?:the|this|a)\s+)?student\s+(?:is\s+(?=(?:\w+ly\s+)?\w+ing\b))?/i, "");
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/** A worked example as its problem and its steps, whether they came one to a line or all in one paragraph. */
export function workedSteps(text: string): { problem: string | null; steps: string[] } {
  const lines = text.replace(/\s+(?=step\s*\d+\s*[:.)])/gi, "\n").split("\n").map((l) => l.trim()).filter(Boolean);
  const asks = /^(?:problem|question|example|task)\s*:\s*/i, lead = lines.length > 1 && asks.test(lines[0]);
  const steps = lines.slice(lead ? 1 : 0).map((l) => l.replace(/^(?:step\s*\d+\s*[:.)]\s*|\d+[:.)]\s+)/i, "")).filter(Boolean);
  return { problem: lead ? lines[0].replace(asks, "") : null, steps };
}

/** "Adds the denominators, too" becomes adds-the-denominators-too, ending on a whole word. */
export function tidyTag(s: string): string {
  const tag = s.trim().toLowerCase().replace(/['’]/g, "").replace(/[^\p{L}\p{M}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "");
  return tag.length < 40 ? tag : tag.slice(0, 40).replace(/-[^-]*$/, "");
}
