import type { CheckSummary } from "@/lib/checks";
import type { Graph, Mastery } from "@/lib/graph/types";
import type { JourneyInput } from "@/lib/journey";
import { nextMastery, outcomeMastery, RESULT_MASTERY, type Verdict } from "@/lib/mastery";
import type { NodeResult } from "@/lib/rootcause/engine";

/**
 * One visitor's way through the sample map, kept in their own tab. Every change to a concept goes through the
 * rules a signed-in student's map uses (lib/mastery): opening a page or a star changes nothing.
 */
export type Found = JourneyInput["found"];
export type SampleSession = {
  v: 1;
  mastery: Record<string, Mastery>;
  /** What they said they were stuck on, and what the diagnosis found under it. */
  target: string | null;
  found: Found | null;
  /** The last set of lesson checks per concept, and how often those checks were taken. */
  lessons: Record<string, { checks: CheckSummary; times: number }>;
  taught: Record<string, Verdict>;
  /** What Aster wrote down, in the visitor's own words. */
  notes: Record<string, { words: string; day: string }>;
  flaws: Record<string, boolean>;
  /** Finished retests per concept. The sample has one set of retest questions, so a second one proves less. */
  retests: Record<string, number>;
};

export const EMPTY: SampleSession = { v: 1, mastery: {}, target: null, found: null, lessons: {}, taught: {}, notes: {}, flaws: {}, retests: {} };

export type SampleEvent =
  | { type: "result"; nodeId: string; result: NodeResult }
  | { type: "diagnosed"; target: string; found: Found | null }
  | { type: "lesson"; nodeId: string; checks: CheckSummary }
  | { type: "taught"; nodeId: string; verdict: Verdict; note?: { words: string; day: string } | null }
  | { type: "flaw"; nodeId: string; passed: boolean }
  | { type: "retested"; target: string }
  | { type: "reset" };

/** So that a page written again goes to the end, as the newest. */
const without = <T>(all: Record<string, T>, id: string) => Object.fromEntries(Object.entries(all).filter(([k]) => k !== id)) as Record<string, T>;
const set = (s: SampleSession, id: string, m: Mastery | null): SampleSession["mastery"] => (m ? { ...s.mastery, [id]: m } : s.mastery);

export function record(s: SampleSession, e: SampleEvent): SampleSession {
  switch (e.type) {
    case "result":
      return { ...s, mastery: set(s, e.nodeId, RESULT_MASTERY[e.result]) };
    case "diagnosed":
      return { ...s, target: e.target, found: e.found };
    case "lesson":
      return {
        ...s,
        mastery: set(s, e.nodeId, outcomeMastery(s.mastery[e.nodeId], { mastery: e.checks.passed ? "amber" : null, ifCurrentIn: ["gap", "untested"] })),
        lessons: { ...s.lessons, [e.nodeId]: { checks: e.checks, times: (s.lessons[e.nodeId]?.times ?? 0) + 1 } },
      };
    case "taught":
      return { ...s, mastery: set(s, e.nodeId, nextMastery("untested", e.verdict)), taught: { ...s.taught, [e.nodeId]: e.verdict }, notes: e.note ? { ...without(s.notes, e.nodeId), [e.nodeId]: e.note } : s.notes };
    case "flaw":
      return { ...s, mastery: set(s, e.nodeId, e.passed ? "green" : "amber"), flaws: { ...s.flaws, [e.nodeId]: e.passed } };
    case "retested":
      return { ...s, retests: { ...s.retests, [e.target]: (s.retests[e.target] ?? 0) + 1 } };
    case "reset":
      return EMPTY;
  }
}

/** Concepts proven in this sitting: a diagnosis doesn't ask about them again, as in the app. */
export const proven = (s: SampleSession) => Object.keys(s.mastery).filter((id) => s.mastery[id] === "green");

const STATES = new Set<unknown>(["green", "amber", "gap", "untested"]);
const isObject = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);

/** Reads what the tab saved. Anything unreadable, or from another version, starts afresh. */
export function readSession(raw: string | null, graph: Graph): SampleSession {
  if (!raw) return EMPTY;
  try {
    const s: unknown = JSON.parse(raw);
    if (!isObject(s) || s.v !== 1) return EMPTY;
    const known = new Set(graph.nodes.map((n) => n.id));
    const keep = <T>(x: unknown, ok: (v: unknown) => boolean) => Object.fromEntries(Object.entries(isObject(x) ? x : {}).filter(([id, v]) => known.has(id) && ok(v))) as Record<string, T>;
    const found = isObject(s.found) && known.has(String(s.found.focus)) && ["gap", "slip", "unsure"].includes(String(s.found.kind)) && Array.isArray(s.found.why)
      ? ({ kind: s.found.kind, focus: s.found.focus, why: s.found.why.map(String) } as Found) : null;
    return {
      v: 1,
      mastery: keep<Mastery>(s.mastery, (v) => STATES.has(v)),
      target: known.has(String(s.target)) ? String(s.target) : null,
      found,
      lessons: keep(s.lessons, (v) => isObject(v) && typeof v.times === "number" && isObject(v.checks) && ["total", "right", "sure"].every((k) => typeof (v.checks as Record<string, unknown>)[k] === "number")),
      taught: keep<Verdict>(s.taught, (v) => ["correct", "partial", "wrong"].includes(String(v))),
      notes: keep(s.notes, (v) => isObject(v) && typeof v.words === "string" && typeof v.day === "string"),
      flaws: keep<boolean>(s.flaws, (v) => typeof v === "boolean"),
      retests: keep<number>(s.retests, (v) => typeof v === "number"),
    };
  } catch {
    return EMPTY;
  }
}
