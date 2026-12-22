import type { Mastery } from "./graph/types";

export type Verdict = "correct" | "partial" | "wrong";

/** The latest evidence wins: correct → green, partial → amber, wrong → gap. */
export function nextMastery(_prev: Mastery, verdict: Verdict): Mastery {
  return verdict === "correct" ? "green" : verdict === "partial" ? "amber" : "gap";
}

/** What a diagnosis concluded about a concept, as its state on the map. */
export const RESULT_MASTERY = { understood: "green", shaky: "amber", gap: "gap" } as const satisfies Record<string, Mastery>;

export const MASTERY_LABEL: Record<Mastery, string> = { untested: "Not tested", green: "Understood", amber: "Shaky", gap: "Gap" };
export const MASTERY_COLOR: Record<Mastery, string> = { untested: "#9aa0c4", green: "#1fae86", amber: "#e9a93a", gap: "#d6457f" };

/**
 * What a learning activity does to a concept's state. `mastery` applies only when the current state is in
 * `ifCurrentIn` (when given), so finishing a lesson never downgrades an understood concept. The app's server
 * action and the public sample both use this rule.
 */
export function outcomeMastery(current: Mastery | undefined, o: { mastery?: Mastery | null; ifCurrentIn?: Mastery[] }): Mastery | null {
  if (!o.mastery) return null;
  return !o.ifCurrentIn || o.ifCurrentIn.includes(current ?? "untested") ? o.mastery : null;
}
