import type { Mastery } from "@/lib/graph/types";

const WORD: Record<Mastery, string> = { green: "understood", amber: "shaky", gap: "gaps", untested: "not tested" };

/** Progress, honestly: one tick per concept, foundations first. Each keeps its place, so a student sees the same tick rise. */
export function Ticks({ states, label, height, className = "" }: { states: Mastery[]; label?: string; height?: number; className?: string }) {
  const say = (["green", "amber", "gap", "untested"] as const).map((s) => [states.filter((x) => x === s).length, s] as const).filter(([n]) => n).map(([n, s]) => `${n} ${WORD[s]}`).join(", ");
  return (
    <span className={`ticks ${className}`} role="img" aria-label={`${label ? `${label}: ` : ""}${say}`} style={height ? ({ "--tick": `${height}px` } as React.CSSProperties) : undefined}>
      {states.map((s, i) => <span key={i} data-s={s} />)}
    </span>
  );
}
