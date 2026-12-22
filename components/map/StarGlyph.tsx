import type { Mastery } from "@/lib/graph/types";
import { STAR } from "./sky/palette";

/**
 * A concept's state as a small sign, the same shape as its star on the map: full ring understood, half ring shaky,
 * dark centre for a gap, bare dot not tested. The shape alone tells them apart, without colour.
 */
export function StarGlyph({ state, dotted = false, size = 20, tone = "paper", className = "" }: { state: Mastery; dotted?: boolean; size?: number; tone?: "paper" | "sky"; className?: string }) {
  const ink = tone === "sky" ? STAR[state] : `var(--g-${state})`;
  return (
    <svg viewBox="0 0 20 20" width={size} height={size} className={`shrink-0 ${className}`} fill="none" stroke={ink} aria-hidden>
      {state === "gap" ? <circle cx="10" cy="10" r="4.6" strokeWidth="2.6" /> : <circle cx="10" cy="10" r={state === "untested" ? 3 : 4} fill={ink} stroke="none" />}
      {state === "green" && <circle cx="10" cy="10" r="7.6" strokeWidth="1.8" />}
      {state === "amber" && <path d="M10 2.4a7.6 7.6 0 0 1 0 15.2" strokeWidth="1.8" />}
      {dotted && <circle cx="10" cy="10" r="9" strokeWidth="1.4" strokeDasharray="1.6 2.2" stroke="currentColor" />}
    </svg>
  );
}
