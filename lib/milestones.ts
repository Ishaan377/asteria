import type { Mastery } from "./graph/types";

/** One-line records of finished sessions. The memory page shows them; two of them also count towards a milestone. */
export const taughtLine = (name: string, verdict: string, unsure: string[] = []) => `Taught back ${name}: ${verdict}${unsure.length ? `. Said they were unsure about ${unsure.join(", ")}` : ""}`;
export const flawLine = (name: string, passed: boolean) => `Find the Flaw on ${name}: ${passed ? "passed" : "missed something"}`;
const TAUGHT = /Taught back .+: correct(\.|$)/, CAUGHT = /Find the Flaw on .+: passed$/;
/** What a finished diagnosis leaves behind: what it found under a concept, or that nothing was missing. */
export const diagnosedLine = (target: string, root: string | null) => (root ? `Root Cause on ${target} found ${root}` : `Root Cause on ${target}: no gap found`);
const DUG = /Root Cause on (.+) found (.+)$/, HELD = /Root Cause on (.+): no gap found$/;
/** Whether something under a concept was missing once, and the concept itself has held since. `sessions` come newest first. */
const cameBack = (sessions: string[]) => sessions.some((s, i) => {
  const held = HELD.exec(s)?.[1];
  return held !== undefined && sessions.slice(i + 1).some((older) => { const dug = DUG.exec(older); return dug?.[1] === held && dug[2] !== held; });
});

/** Firsts worth marking. Each one is something a student showed, never something they opened. */
export type MilestoneId = "fixed" | "full" | "taught" | "pages" | "caught" | "ready" | "kept";
export const MILESTONES: { id: MilestoneId; title: string; how: string }[] = [
  { id: "fixed", title: "Fixed a gap", how: "Get something wrong, then prove you understand it." },
  { id: "full", title: "Full circle", how: "Fix what was missing underneath, then solve the one you were stuck on." },
  { id: "taught", title: "Taught it back", how: "Explain a concept well enough to teach it." },
  { id: "pages", title: "Five pages", how: "Teach Aster five different things." },
  { id: "caught", title: "Caught the flaw", how: "Spot the mistake in someone else's working." },
  { id: "ready", title: "Test ready", how: "Understand every topic on one of your tests." },
  { id: "kept", title: "Still knew it", how: "Pass a quick check two weeks after learning it." },
];

export type Evidence = {
  /** Concepts with a recorded mix-up or gap, and how each stands now. */
  mixedUp: (Mastery | undefined)[];
  /** One line for each finished session, newest first. */
  sessions: string[];
  /** Pages in Aster's notebook. */
  pages: number;
  /** The topics on each test the student has described. */
  tests: Mastery[][];
  /** Longest run of passed reviews on one understood concept, as a step (0 none, 3 the two-week check). */
  reviewStep: number;
};
export function milestones(e: Evidence): Record<MilestoneId, boolean> {
  return {
    fixed: e.mixedUp.includes("green"),
    full: cameBack(e.sessions),
    taught: e.sessions.some((s) => TAUGHT.test(s)),
    pages: e.pages >= 5,
    caught: e.sessions.some((s) => CAUGHT.test(s)),
    ready: e.tests.some((t) => t.length > 0 && t.every((m) => m === "green")),
    kept: e.reviewStep >= 3,
  };
}
