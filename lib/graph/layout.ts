/** New positions for the concepts on one level so neighbours are at least `gap` apart, in the same order and around the same centre. */
export function spreadLevel(xs: number[], gap: number): number[] {
  const order = xs.map((x, i) => [x, i] as const).sort((a, b) => a[0] - b[0]);
  const placed = order.map(([x]) => x);
  for (let i = 1; i < placed.length; i++) placed[i] = Math.max(placed[i], placed[i - 1] + gap);
  const shift = (xs.reduce((s, v) => s + v, 0) - placed.reduce((s, v) => s + v, 0)) / xs.length;
  const out = new Array<number>(xs.length);
  order.forEach(([, i], k) => (out[i] = placed[k] + shift));
  return out;
}
