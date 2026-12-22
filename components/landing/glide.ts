/** Something following a value that jumps, such as a scroll position moved by the clicks of a wheel. */
export type Glide = { at: number; speed: number };

/**
 * One frame closer to `to`. It gathers pace and slows down like something with weight, never overshoots by itself, and
 * never goes quicker than `most` a second, so one hard flick still plays every part instead of skipping to the end.
 */
export function glide(g: Glide, to: number, ms: number, { pull = 8, most = 0.4 } = {}): Glide {
  let { at, speed } = g;
  // After a stall it carries on from where it was. Making up the lost time would be seen as a jump.
  const span = Math.min(34, Math.max(1, ms)), steps = Math.ceil(span / 4), h = span / 1000 / steps;
  for (let i = 0; i < steps; i++) {
    speed += (pull * pull * (to - at) - 2 * pull * speed) * h;
    speed = Math.min(most, Math.max(-most, speed));
    at += speed * h;
  }
  return Math.abs(to - at) < 0.0004 && Math.abs(speed) < 0.002 ? { at: to, speed: 0 } : { at, speed };
}
