/** The maths of the sidebar's star rows, kept apart from the canvas so it can be tested. */

/** Distance between rows, in CSS pixels. */
export const ROW = 9.8;
/** Distance between stars in a row. */
export const GAP = 9.8;
/** The rows climb at exactly 45 degrees. */
export const SLANT = -Math.PI / 4;
/** Drift in pixels a second. Every other row goes the other way. */
export const DRIFT = 2.1;
/** Rings around the cursor: how far each one reaches and how bright it is. The open tab is 1, so the cursor never outshines it. */
export const RINGS = [
  { reach: ROW * 1.4, glow: 0.58 },
  { reach: ROW * 2.4, glow: 0.3 },
  { reach: ROW * 3.4, glow: 0.13 },
];

/** The finer stars of the phone's menu. The whole pattern is drawn at `grain`, and each star a touch smaller again: a third smaller in all, with the gaps between them as wide as on a laptop. */
export const FINE = { grain: 0.69, star: 0.96 };

export type Box = { x: number; y: number; w: number; h: number };

/** How far a point is outside a rounded box; negative inside. */
export function outside(px: number, py: number, b: Box, r = 12): number {
  const qx = Math.abs(px - b.x - b.w / 2) - b.w / 2 + r, qy = Math.abs(py - b.y - b.h / 2) - b.h / 2 + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

export function ringGlow(distance: number): number {
  for (const r of RINGS) if (distance <= r.reach) return r.glow;
  return 0;
}

/** Where a row has drifted to. Star `n` stands at `n * GAP + shift`; odd rows start half a step along. */
export const shift = (row: number, seconds: number) => ((row & 1) / 2) * GAP + (row & 1 ? -1 : 1) * DRIFT * seconds;

/** The part of a row that crosses a `w` by `h` box, as distances along the row, or null if it misses. The row's own middle is at `mx`, `my`, measured from the box's corner. */
export function crossing(mx: number, my: number, w: number, h: number, edge = 8): [number, number] | null {
  const cos = Math.cos(SLANT), sin = Math.sin(SLANT);
  const across = (mid: number, dir: number, size: number) => [(-edge - mid) / dir, (size + edge - mid) / dir].sort((a, b) => a - b);
  const [x0, x1] = across(mx, cos, w), [y0, y1] = across(my, sin, h);
  const from = Math.max(x0, y0), to = Math.min(x1, y1);
  return from < to ? [from, to] : null;
}

/** Eases towards a brightness: quick to light up, slower to fade. `trail` is how long the fade lingers, in seconds. */
export function ease(now: number, goal: number, dt: number, trail: number): number {
  return goal + (now - goal) * Math.exp(-dt / (goal > now ? 0.035 : trail));
}
