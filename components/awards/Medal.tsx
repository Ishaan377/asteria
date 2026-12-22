import { ViewTransition } from "react";
import type { Mastery } from "@/lib/graph/types";
import { medalFor, needed, TIER_NAME } from "@/lib/medals";
import { SubjectIcon } from "@/components/subjects/SubjectIcon";

/**
 * A subject's badge and its award in one: a ring with one tick per concept around the subject's icon. Until the first
 * medal is earned the disc fills with bronze, as far as the student has come; then it sets.
 */
export function Medal({ states, icon, color, size = 56, turn = false, name, className = "" }: {
  states: Mastery[]; icon: string; color?: string; size?: number; turn?: boolean;
  /** Give the same badge the same name on two pages and it travels between them. */ name?: string; className?: string;
}) {
  const total = states.length, green = states.filter((s) => s === "green").length, { tier } = medalFor(green, total);
  // Lit ticks first, so the ring fills like a dial. What is shaky or missing is the map's job to show.
  const w = Math.min(4.6, total ? 190 / total : 4);
  const fill = tier === "none" && total ? green / needed("bronze", total) : 0;
  const badge = (
    <span
      className={`medal ${className}`} style={{ width: size, height: size, ...(color ? { "--subject": color } : {}) } as React.CSSProperties} role="img"
      aria-label={total ? `${TIER_NAME[tier]}${tier === "none" ? "" : " medal"}, ${green} of ${total} concepts understood` : "No map yet"}
    >
      <svg viewBox="0 0 100 100" aria-hidden>
        {total ? states.map((_, i) => {
          const lit = i < green, a = (i / total) * Math.PI * 2 - Math.PI / 2;
          const at = (r: number) => [(50 + Math.cos(a) * r).toFixed(2), (50 + Math.sin(a) * r).toFixed(2)];
          const [x1, y1] = at(41.5), [x2, y2] = at(lit ? 49.5 : 45);
          return <line key={i} data-s={lit ? "green" : undefined} x1={x1} y1={y1} x2={x2} y2={y2} strokeWidth={w.toFixed(2)} />;
        }) : <circle cx="50" cy="50" r="44" fill="none" stroke="currentColor" strokeOpacity=".3" strokeWidth="2" strokeDasharray="3 6" />}
      </svg>
      <span className={`medal-disc ${turn ? "medal-turn" : ""}`} data-tier={tier} data-fill={fill > 0 && size >= 60 ? "" : undefined} style={fill ? ({ "--fill": fill } as React.CSSProperties) : undefined}>
        <SubjectIcon icon={icon} size={Math.round(size * 0.32)} />
      </span>
    </span>
  );
  return name ? <ViewTransition name={name} share="travel-badge" default="none">{badge}</ViewTransition> : badge;
}
