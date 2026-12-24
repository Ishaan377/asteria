/**
 * The rules of the little meteors behind the page, kept apart from the drawing so they can be tested. A meteor is a tiny
 * square head on a long thin line, and it is gone in about a second. Lengths are counted in drawn pixels, going across.
 */

/** How far one falls for every pixel it goes across: an angle of about 34 degrees. */
export const FALL = 2 / 3;

/** Side of one drawn pixel in CSS pixels: a little finer on a phone, so the head is smaller there too. Always a whole number of the screen's own dots, to stay crisp. */
export const pixelFor = (width: number, dpr: number) => Math.max(1, Math.round((width < 700 ? 1.4 : 2) * dpr)) / dpr;
/** The palette's own indigo, deeper and paler. Never another colour. */
export const SHADES = ["#373dc4", "#464ddb", "#5157e6", "#6970ef", "#7f86f5", "#979df8"];
/** Heads as pixels right of and above the leading one: two by two, or that with a corner off. */
export const HEADS = [[[0, 0], [1, 0], [0, 1], [1, 1]], [[0, 0], [1, 0], [0, 1]]] as const;

export type Meteor = {
  /** Where its head comes into view. */ x: number; y: number; head: number; shade: number; tail: number;
  /** How far it goes until the end of its tail has left too, and how long that takes. */ path: number; seconds: number;
  /** Its speed at the start as a share of its average. The rest is acceleration. */ from: number;
  /** Seconds before it sets off. */ wait: number;
};
type Random = () => number;
const between = (r: Random, a: number, b: number) => a + (b - a) * r();

/** One meteor for a pane of `w` by `h` pixels. `along` picks its path: 0 comes in over the top towards the left, 1 far down the right edge. */
export function launch(w: number, h: number, r: Random, last = -1, along = r()): Meteor {
  const c = w * 0.34 + along * (w * 0.66 + (h * 0.62) / FALL), x = Math.min(w, Math.round(c)), y = Math.max(0, Math.round((c - w) * FALL));
  // Never the same blue twice running.
  const shade = (last + 1 + Math.floor(r() * (last < 0 ? SHADES.length : SHADES.length - 1))) % SHADES.length;
  // The wider the screen, the longer the tail.
  const tail = Math.round(w * between(r, 0.28, 0.5)), path = Math.ceil(Math.min(x, (h - y) / FALL)) + tail + 5;
  // Each has its own speed, measured against the screen so that all of them are quick on any.
  return { x, y, head: r() < 0.7 ? 0 : 1, shade, tail, path, seconds: path / ((w + h) / 2 / between(r, 0.47, 0.98)), from: between(r, 0.22, 0.42), wait: 0 };
}

/** How it gathers speed, as the four numbers of a CSS timing curve. Its speed grows evenly from `from` times its average until it is gone. */
export const curve = (m: Meteor) => [1 / 3, m.from / 3, 2 / 3, (1 + m.from) / 3];

/** How strong the line is `i` pixels behind the head, or 0 where it has a gap: solid, then fading, then breaking up. */
export function trail(m: Meteor, i: number): number {
  const k = i / m.tail;
  if (k >= 1 || (k > 0.8 && i % 3 === 0) || (k > 0.6 && i % 5 === 0)) return 0;
  return 0.8 * (1 - k) ** 1.35;
}

/** Seconds of quiet between two of them. */
const QUIET = [45, 60] as const;
export const quiet = (r: Random) => between(r, ...QUIET);
/** The chance that a storm comes instead of one: about every half hour, on average. */
export const STORM = (QUIET[0] + QUIET[1]) / 2 / (30 * 60);

/** What sets off on one turn: one, or very rarely a storm. */
export const turn = (w: number, h: number, r: Random, last = -1): Meteor[] => (r() < STORM ? storm(w, h, r) : [launch(w, h, r, last)]);

/** About twenty-five on a phone and forty on a laptop, within a few seconds, and spread over the whole pane so they never fall in one clump. */
export function storm(w: number, h: number, r: Random): Meteor[] {
  const count = Math.round(Math.min(46, 9 + w / 18));
  let last = -1;
  return Array.from({ length: count }, (_, i) => {
    const m = launch(w, h, r, last, (i + r()) / count);
    last = m.shade;
    return { ...m, wait: r() * 3 };
  });
}
