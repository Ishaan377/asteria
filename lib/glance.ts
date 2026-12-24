import type { Mood } from "@/lib/mood";

/** What Aster can show while someone is still explaining. Anything unclear is "curious", and he just keeps listening. */
export const GLANCES = ["curious", "puzzled", "got it"] as const satisfies readonly Mood[];
export type Glance = (typeof GLANCES)[number];

const ENOUGH_WORDS = 5;

/** The part of an unfinished explanation it is fair to react to: whole sentences while they type, all of it once they pause. */
export function sayable(text: string, paused: boolean): string | null {
  const said = (paused ? text : (/^[\s\S]*[.!?।\n](?=\s|$)/.exec(text)?.[0] ?? "")).trim();
  return said.split(/\s+/).filter(Boolean).length >= ENOUGH_WORDS ? said : null;
}

/** A look belongs to the words it was for. Change those words and he goes back to listening until he has heard the new ones. */
export function stillTrue(look: { said: string; mood: Glance } | null, text: string): Glance | null {
  return look && look.mood !== "curious" && text.trim().startsWith(look.said) ? look.mood : null;
}
