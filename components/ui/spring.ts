/** One axis of something that is pulled towards a goal and never overshoots it. `pull` is how eager it is: 9 arrives in about half a second, 3 takes its time. */
export type Pulled = { at: number; v: number };

/** Exact for any length of frame, so a slow device sees fewer steps of the same movement. */
export function pullTo({ at, v }: Pulled, goal: number, pull: number, dt: number): Pulled {
  const from = at - goal, k = v + pull * from, fade = Math.exp(-pull * dt);
  return { at: goal + (from + k * dt) * fade, v: (v - pull * k * dt) * fade };
}
export const settled = ({ at, v }: Pulled, goal: number) => Math.abs(at - goal) < 0.4 && Math.abs(v) < 4;
