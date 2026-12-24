import { Fragment } from "react";
import { looksMath, splitFractions } from "@/lib/maths";
import { Frac } from "@/components/ui/Frac";

/** His words as pieces that arrive one at a time: a word, or a whole fraction. The topic's name is set in bold. */
function pieces(text: string, maths: boolean, topic?: string): { say: React.ReactNode; gap: string }[] {
  const out: { say: React.ReactNode; gap: string }[] = [];
  // The space after a word stays outside it, so a line can end there without the space taking up room.
  const words = (s: string, bold = false) => s.split(/(?<=\s)/).filter(Boolean).forEach((w) => { const say = w.trimEnd(); out.push({ say: bold ? <strong>{say}</strong> : say, gap: w.slice(say.length) }); });
  for (const p of maths ? splitFractions(text) : [text]) {
    if (typeof p !== "string") {
      out.push({ say: <Frac n={p.n} d={p.d} />, gap: "" });
      continue;
    }
    const at = topic ? p.indexOf(topic) : -1;
    if (at < 0) words(p);
    else {
      words(p.slice(0, at));
      words(p.slice(at, at + topic!.length), true);
      words(p.slice(at + topic!.length));
    }
  }
  return out;
}

/**
 * What the classmate is saying. Pops from its tail, then the words arrive one by one. Three dots while he works something
 * out. The tail points down at him where the bubble sits over his head, and left at him from the width named by `beside`, or at any width.
 */
export function Bubble({ text, thinking = false, beside = "sm", maths = looksMath(text), topic, className = "" }: { text: string; thinking?: boolean; beside?: "any" | "sm" | "lg"; maths?: boolean; topic?: string; className?: string }) {
  return (
    <div key={thinking ? "…" : text} className={`says says-${beside} relative w-fit rounded-[22px] bg-card px-5 py-3.5 text-ink ${className}`}>
      {thinking ? (
        <span className="dots" aria-hidden><i /><i /><i /></span>
      ) : (
        <>
          <p className="sr-only">Classmate: {text}</p>
          <p aria-hidden>{pieces(text, maths, topic).map((w, i) => <Fragment key={i}><span style={{ animationDelay: `${90 + Math.min(i, 30) * 34}ms` }}>{w.say}</span>{w.gap}</Fragment>)}</p>
        </>
      )}
    </div>
  );
}
