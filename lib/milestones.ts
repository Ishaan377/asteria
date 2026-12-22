import type { Mastery } from "./graph/types";

/** One-line records of finished sessions. The memory page shows them; two of them also count towards a milestone. */
export const taughtLine = (name: string, verdict: string, unsure: string[] = []) => `Taught back ${name}: ${verdict}${unsure.length ? `. Said they were unsure about ${unsure.join(", ")}` : ""}`;
export const flawLine = (name: string, passed: boolean) => `Find the Flaw on ${name}: ${passed ? "passed" : "missed something"}`;
const TAUGHT = /Taught back .+: correct(\.|$)/, CAUGHT = /Find the Flaw on .+: passed$/;

/** Firsts worth marking. Each one is something a student showed, never something they opened. */
export type MilestoneId = "fixed" | "taught" | "caught" | "ready" | "kept";
export const MILESTONES: { id: MilestoneId; title: string; how: string }[] = [
  { id: "fixed", title: "Fixed a gap", how: "Get something wrong, then prove you understand it." },
  { id: "taught", title: "Taught it back", how: "Explain a concept well enough to teach it." },
  { id: "caught", title: "Caught the flaw", how: "Spot the mistake in someone else's working." },
  { id: "ready", title: "Test ready", how: "Understand every topic on one of your tests." },
  { id: "kept", title: "Still knew it", how: "Pass a quick check two weeks after learning it." },
];

export type Evidence = {
  /** Concepts with a recorded mix-up or gap, and how each stands now. */
  mixedUp: (Mastery | undefined)[];
  sessions: string[];
  /** The topics on each test the student has described. */
  tests: Mastery[][];
  /** Longest run of passed reviews on one understood concept, as a step (0 none, 3 the two-week check). */
  reviewStep: number;
};
export function milestones(e: Evidence): Record<MilestoneId, boolean> {
  return {
    fixed: e.mixedUp.includes("green"),
    taught: e.sessions.some((s) => TAUGHT.test(s)),
    caught: e.sessions.some((s) => CAUGHT.test(s)),
    ready: e.tests.some((t) => t.length > 0 && t.every((m) => m === "green")),
    kept: e.reviewStep >= 3,
  };
}
