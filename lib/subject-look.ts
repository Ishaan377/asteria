import { SUBJECT_COLORS, SUBJECT_ICONS } from "@/lib/db/types";

type Icon = (typeof SUBJECT_ICONS)[number];
const [green, yellow, orange, wine, blue, violet, teal] = SUBJECT_COLORS;
/** What a subject's name says about it. The first match wins, so "biochemistry" is biology and "computer science" is code. */
const LOOKS: [RegExp, Icon, string][] = [
  [/\b(comput\w*|program\w*|cod(e|ing)|software|algorithms?|python|java\w*|data structures?|cs)\b/i, "code", teal],
  [/\b(bio\w*|cells?|genetics?|anatomy|botany|zoology|ecology|dna)\b/i, "dna", green],
  [/\b(chem\w*|organic|reactions?|acids?|periodic)\b/i, "flask", orange],
  [/\b(physics|mechanics|circuits?|electric\w*|quantum|thermo\w*|optics|waves|forces?)\b/i, "atom", violet],
  [/\b(math\w*|calculus|algebra|geometry|trig\w*|statistics?|probability|account\w*|economics?)\b/i, "calculator", blue],
  [/\b(history|geograph\w*|civics|politic\w*|world|social)\b/i, "globe", yellow],
  [/\b(english|literature|hindi|french|spanish|sanskrit|poetry|essays?|writing|grammar|languages?)\b/i, "pen", wine],
];

/** An icon and colour for a subject nobody has picked them for. Its medal wears them. */
export function lookFor(name: string): { icon: Icon; color: string } {
  const hit = LOOKS.find(([words]) => words.test(name));
  return { icon: hit?.[1] ?? "book", color: hit?.[2] ?? green };
}
