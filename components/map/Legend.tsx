import { MASTERY_LABEL } from "@/lib/mastery";
import type { Mastery } from "@/lib/graph/types";
import { StarGlyph } from "./StarGlyph";

const ORDER: Mastery[] = ["green", "amber", "gap", "untested"];
const counted = (m: Mastery, n: number) => (m === "gap" && n !== 1 ? "gaps" : MASTERY_LABEL[m].toLowerCase());

/** What each star means. With counts, it also says how many concepts are in each state. */
export function Legend({ counts, notes = true, className = "" }: { counts?: Record<Mastery, number>; notes?: boolean; className?: string }) {
  return (
    <ul className={`flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-2 ${className}`} aria-label={counts ? "How much of this map you know" : "What the stars mean"}>
      {ORDER.map((m) => (
        <li key={m} className="flex items-center gap-1.5">
          <StarGlyph state={m} /> {counts && <strong className="text-ink tabular-nums">{counts[m]}</strong>} {counts ? counted(m, counts[m]) : MASTERY_LABEL[m]}
        </li>
      ))}
      {notes && (
        <li className="flex items-center gap-1.5">
          <svg viewBox="0 0 20 20" width={20} height={20} fill="none" stroke="currentColor" aria-hidden><circle cx="10" cy="10" r="7.6" strokeWidth="1.8" strokeDasharray="1.8 2.4" /></svg> Not in your notes
        </li>
      )}
    </ul>
  );
}
