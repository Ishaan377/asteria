import { looksMath, splitFractions } from "@/lib/maths";
import { Frac } from "./Frac";

/** Text with its fractions set as fractions. Anything that isn't maths comes out exactly as it went in. */
export function MathText({ text, maths = looksMath(text) }: { text: string; /** Decided by the text itself, unless the question around it already settles it. */ maths?: boolean }) {
  return maths ? splitFractions(text).map((p, i) => (typeof p === "string" ? p : <Frac key={i} n={p.n} d={p.d} />)) : text;
}
