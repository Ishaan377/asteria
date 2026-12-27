import type { Turn } from "./teachback";

/**
 * What Aster writes down when you have taught him something: one sentence or two of your own explanation, never the AI's.
 * Pure, so the app, the sample and the tests share it.
 */
export type NotePage = { nodeId: string; name: string; words: string; /** Day it was taught, as YYYY-MM-DD. */ day: string | null };

/** What fits on a page in his handwriting. */
export const PAGE = 210;
const sentences = (s: string) => s.match(/[^.!?\n]+(?:[.!?]+(?=\s|$)|\n|$)|[^\n]+$/g)?.map((x) => x.trim()).filter(Boolean) ?? [];
const words = (s: string) => s.split(/\s+/).filter(Boolean).length;

/** The part of an explanation worth keeping: the end of the last thing you told him, which is the version he understood. */
export function noteFrom(turns: Turn[]): string | null {
  const said = turns.filter((t) => t.role === "student").map((t) => t.text.replace(/\s+/g, " ").trim()).filter(Boolean);
  // A last word like "yes" explains nothing: go back to the last thing that does.
  const last = [...said].reverse().find((s) => words(s) >= 6);
  if (!last) return null;
  const kept: string[] = [];
  for (const s of sentences(last).reverse()) {
    if ([s, ...kept].join(" ").length > PAGE) break;
    kept.unshift(s);
  }
  // "Oh wait." and "No." were for the conversation, not for the page.
  while (kept.length > 1 && words(kept[0]) <= 3) kept.shift();
  if (words(kept.join(" ")) >= 6) return kept.join(" ");
  // One very long sentence: as much of it as fits, cut between words.
  const cut = last.slice(0, PAGE - 1).replace(/\s+\S*$/, "");
  return cut.length < last.length ? `${cut}…` : cut;
}

/** One line in a student's memory. The Memory page shows it, and can delete it. */
export const noteLine = (name: string, note: string) => `Aster wrote down ${name}: ${note}`;
const NOTE = /^(?:(\d{4}-\d{2}-\d{2}): )?Aster wrote down (.+?): ([\s\S]+)$/;
export function readNote(line: string): { day: string | null; name: string; words: string } | null {
  const m = NOTE.exec(line);
  return m ? { day: m[1] ?? null, name: m[2], words: m[3] } : null;
}

/** One page for each concept, the latest version of it, newest first. */
export function notebook(rows: { node_id: string | null; text: string; updated_at?: string }[]): NotePage[] {
  const pages = new Map<string, NotePage>();
  for (const r of [...rows].sort((a, b) => (b.updated_at ?? "").localeCompare(a.updated_at ?? ""))) {
    const n = readNote(r.text), key = r.node_id ?? n?.name;
    if (n && key && !pages.has(key)) pages.set(key, { nodeId: key, ...n });
  }
  return [...pages.values()];
}

/** Little drawings he puts beside a note. Which one depends only on the name, so a page never changes. */
export const DOODLES = ["pizza", "hill", "stairs", "machine", "plant", "plane"] as const;
export type Doodle = (typeof DOODLES)[number];
const FITS: [RegExp, Doodle][] = [[/fraction|ratio|percent|part/i, "pizza"], [/slope|gradient|rate|speed|line|graph/i, "hill"], [/function|rule|equation|algebra|formula/i, "machine"], [/cell|plant|photo|bio|leaf|dna/i, "plant"], [/force|motion|flight|energy|wave/i, "plane"]];
export function doodleFor(name: string): Doodle {
  const fit = FITS.find(([r]) => r.test(name));
  if (fit) return fit[1];
  let n = 7;
  for (const c of name) n = (n * 31 + c.charCodeAt(0)) >>> 0;
  return DOODLES[n % DOODLES.length];
}
/** What he scribbles in the margin. He is never quite aware of what is going on. */
export const MARGINS = ["pencil still missing!!", "I knew that. (I didn't.)", "ask about lunch", "read this twice", "tell mum I was in class", "so THAT's why"];
export const marginFor = (i: number) => MARGINS[i % MARGINS.length];
