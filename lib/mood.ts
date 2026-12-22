/** How the classmate feels about what he was just told. The AI says so with each question; the sample's script does too. */
export const MOODS = ["curious", "puzzled", "surprised", "got it"] as const;
export type Mood = (typeof MOODS)[number];

/** A fair guess from his words, for a question that came without a mood. */
export function moodOf(text: string): Mood {
  const t = text.toLowerCase();
  if (/\b(i get it|got it|that makes (so much |more )?sense|now i see|oh,? i see)\b/.test(t)) return "got it";
  if (/\b(wait|hmm|huh|confus|don'?t (get|understand|see)|not sure|lost me)|\bbut (if|how|why|what|then|isn'?t|doesn'?t|wouldn'?t)\b/.test(t)) return "puzzled";
  if (/\b(whoa|wow|no way|really)\b|\boh+[!,]|!\?|\?!/.test(t)) return "surprised";
  return "curious";
}
