import type { Mastery } from "./graph/types";
import type { Verdict } from "./mastery";

/** What just happened in a learning feature. */
export type FlowEvent =
  | { kind: "xray"; nodeId: string }
  | { kind: "rootcause"; root: string }
  | { kind: "lesson"; nodeId: string }
  | { kind: "teachback"; nodeId: string; verdict: Verdict }
  | { kind: "flaw"; nodeId: string; passed: boolean; target?: string | null };

export type FlowFeature = "rootcause" | "lesson" | "teachback" | "flaw" | "retest" | "review-scheduled";
export type FlowStep = { feature: FlowFeature; nodeId: string; /** On a retest: the gap that was just closed underneath. */ fixed?: string };

/**
 * The one learning loop: X-ray finds the mistake → Root Cause digs to the gap → lesson → Teach-Back proves it →
 * Find the Flaw challenges it → the concept the student was originally stuck on is retested (or, if the gap was
 * that concept itself, a review is scheduled). Any failed check goes back to the lesson.
 */
export function nextStepAfter(e: FlowEvent): FlowStep {
  switch (e.kind) {
    case "xray":
      return { feature: "rootcause", nodeId: e.nodeId };
    case "rootcause":
      return { feature: "lesson", nodeId: e.root };
    case "lesson":
      return { feature: "teachback", nodeId: e.nodeId };
    case "teachback":
      return { feature: e.verdict === "correct" ? "flaw" : "lesson", nodeId: e.nodeId };
    case "flaw":
      if (!e.passed) return { feature: "lesson", nodeId: e.nodeId };
      return e.target && e.target !== e.nodeId ? { feature: "retest", nodeId: e.target, fixed: e.nodeId } : { feature: "review-scheduled", nodeId: e.nodeId };
  }
}

export type StudyFeature = Exclude<FlowFeature, "retest" | "review-scheduled">;
/** The most useful thing to do with one concept, going only by what is known about it. */
export function bestStep(state: Mastery): StudyFeature {
  return state === "gap" ? "lesson" : state === "amber" ? "teachback" : state === "green" ? "flaw" : "rootcause";
}

/** Where a map's screens live: a student's own map under /app, or the public sample under /try. */
export type MapBase = { map: string; steps: string };
export const appBase = (mapId: string): MapBase => ({ map: `/app/map/${mapId}`, steps: `/app/map/${mapId}` });
export const TRY_BASE: MapBase = { map: "/try/map", steps: "/try" };

export function stepHref(mapId: string, step: FlowStep, target?: string | null, base: MapBase = appBase(mapId)): string {
  if (step.feature === "review-scheduled") return `${base.map}?root=${encodeURIComponent(step.nodeId)}`;
  if (step.feature === "retest") return `${base.steps}/rootcause?node=${encodeURIComponent(step.nodeId)}&step=retest${step.fixed ? `&fixed=${encodeURIComponent(step.fixed)}` : ""}`;
  const t = target && target !== step.nodeId ? `&target=${encodeURIComponent(target)}` : "";
  return `${base.steps}/${step.feature}?node=${encodeURIComponent(step.nodeId)}${t}`;
}

export const STEP_LABEL: Record<FlowFeature, string> = {
  rootcause: "Find out why",
  lesson: "Learn it",
  teachback: "Teach it back",
  flaw: "Take the challenge",
  retest: "Now retry what you were stuck on",
  "review-scheduled": "See your map",
};
