/** Where every layer of the exploded topic sits at one moment of the scroll. `at` runs from 0 (closed) to 1 (closed and mended). */
export type Pose = { open: number; layers: { z: number; lean: number; turn: number; lit: number; missing: number }[] };

const ease = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** Open, with the missing layer showing: the one still that tells the whole idea. */
export const STILL = 0.59;
/** The scene has five parts, and each gets the same share of the scroll. */
export const PARTS = 5;

/** `reach` is the most room there is between two layers, in pixels. */
export function pose(at: number, reach: number, count = 7): Pose {
  const open = ease(0.17, 0.39, at) * (1 - ease(0.8, 0.98, at)), wide = Math.min(94, Math.max(24, reach)) - 15;
  const missing = ease(0.4, 0.48, at) * (1 - ease(0.6, 0.67, at)), sway = ease(0.42, 0.585, at) * (1 - ease(0.63, 0.78, at));
  // The top lifts off first and lands last, so the gaps open and close in a wave instead of all at once.
  const z = [0];
  for (let i = 1; i < count; i++) {
    const late = (count - 1 - i) * 0.014;
    z.push(z[i - 1] + 15 + wide * ease(0.17 + late, 0.306 + late, at) * (1 - ease(0.8 + (i - 1) * 0.014, 0.91 + (i - 1) * 0.014, at)));
  }
  const middle = z[count - 1] / 2;
  return {
    open,
    layers: Array.from({ length: count }, (_, i) => ({
      z: z[i] - middle,
      // The higher a layer is, the further it leans: that is what a gap at the bottom does.
      lean: (i * sway) ** 2 * 0.0033, turn: i * sway * 1.1,
      lit: ease(0.63 + i * 0.018, 0.69 + i * 0.018, at),
      missing: i === 0 ? missing : 0,
    })),
  };
}

export const poseVars = (l: Pose["layers"][number]): Record<string, string> => ({ "--z": `${l.z.toFixed(1)}px`, "--lean": l.lean.toFixed(4), "--turn": `${l.turn.toFixed(2)}deg`, "--lit": l.lit.toFixed(3), "--missing": l.missing.toFixed(3) });
