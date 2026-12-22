import { stepHref, TRY_BASE, type FlowStep } from "@/lib/flow";
import { nextMove } from "@/lib/focus";
import { demoGraph } from "./calculus";
import type { SampleSession } from "./session";

export type SampleNext = { nodeId: string; title: string; note: string; action: string; href: string };
const name = (id: string) => demoGraph.nodes.find((n) => n.id === id)?.name ?? id;
const at = (step: FlowStep, target: string | null, title: string, note: string, action: string): SampleNext => ({ nodeId: step.nodeId, title, note, action, href: stepHref("sample", step, target, TRY_BASE) });

/** Where most people start: a topic that is usually stuck on something else. */
export const sampleStart = at({ feature: "rootcause", nodeId: "slope" }, null, "Not sure? Start with Slope", "Many people who get slope wrong are missing something further down.", "Find out why");

/** Carry on from where the visitor's own answers left off. */
export function nextStep(s: SampleSession): SampleNext {
  const { target, found } = s;
  if (target && found) {
    const f = found.focus, state = s.mastery[f] ?? "untested";
    // Explaining it well marks it understood, and the challenge still comes next, as in the app.
    if (state !== "green" || (s.taught[f] === "correct" && !s.flaws[f])) {
      if (!s.lessons[f]?.checks.passed) return at({ feature: "lesson", nodeId: f }, target, `Learn ${name(f)}`, f === target ? "That's where your answers broke down." : `It's what was missing under ${name(target)}.`, "Start the lesson");
      if (s.taught[f] !== "correct") return at({ feature: "teachback", nodeId: f }, target, `Explain ${name(f)}`, "You passed the lesson's checks. Saying it in your own words is the real test.", "Teach it back");
      return at({ feature: "flaw", nodeId: f }, target, `Catch the mistake in ${name(f)}`, "One more check before this counts as understood.", "Take the challenge");
    }
    if (f !== target && s.mastery[target] !== "green") return at({ feature: "retest", nodeId: target }, null, `Back to ${name(target)}`, `${name(f)} is in place now. See if ${name(target)} makes sense.`, "Try it again");
  }
  const move = nextMove(demoGraph, s.mastery);
  if (move.kind === "lesson") return at({ feature: "lesson", nodeId: move.nodeId }, target, `Learn ${name(move.nodeId)}`, "Your answers showed a gap here.", "Start the lesson");
  if (move.kind === "teachback") return at({ feature: "teachback", nodeId: move.nodeId }, target, `Explain ${name(move.nodeId)}`, "You got it right, but with some doubt.", "Teach it back");
  if (move.kind === "diagnose") return at({ feature: "rootcause", nodeId: move.nodeId }, null, `Try ${name(move.nodeId)} next`, "You haven't tested this one yet.", "Find out why");
  return at({ feature: "review-scheduled", nodeId: target ?? "slope" }, null, "Every concept understood", "Have a look at the whole map.", "Open the map");
}
