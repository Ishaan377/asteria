import { needed } from "@/lib/medals";

/** How medals work, drawn: a subject's ticks in a row, with bronze, silver and gold waiting at the tick that earns them. */
export function MedalTrack({ green, total, className = "" }: { green: number; total: number; className?: string }) {
  if (!total) return null;
  const marks = (["bronze", "silver", "gold"] as const).map((tier) => ({ tier, at: needed(tier, total) }));
  return (
    <div className={`track ${className}`} role="img" aria-label={`${green} of ${total} understood. ${marks.map((m) => `${m.tier} at ${m.at}`).join(", ")}.`}>
      {Array.from({ length: total }, (_, i) => {
        const mark = marks.find((m) => m.at === i + 1);
        return (
          <span key={i} data-lit={i < green ? "" : undefined}>
            {mark && <span className="track-mark"><span className="medal-disc" data-tier={mark.tier} /><span>{mark.at}</span></span>}
          </span>
        );
      })}
    </div>
  );
}
