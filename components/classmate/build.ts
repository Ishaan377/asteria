import { elbow, SHOULDER, type P3, type Rig } from "./actor";

/** How he is put together, in one place, so the flat drawing and the 3D model are the same person. Units are his own, y up. */
export const HIP = 88, NECK = 192;
/** Flat, bright and few: one colour a thing, one darker tone where it needs an edge. */
export const C = {
  skin: "#dc965f", skinMid: "#cd8650", skinDark: "#c47c47", cheek: "#e97f5c", hair: "#33296b", hairDark: "#261d55", hairLine: "#5143a0", frame: "#1b1640", ink: "#1b1640",
  top: "#6b78ff", topDark: "#5461e6", sleeve: "#7f8bff", bag: "#ffc53a", bagDark: "#f0a51f", trouser: "#2b3170", shoe: "#4350cf", sole: "#e4e8ff", sockA: "#ff7f68", sockB: "#ffc53a", mouth: "#5b1a35", tongue: "#ff8088",
};
/** His curls: where each ball of hair sits and how big it is. */
export const CURLS = {
  back: [[-86, 312, 33], [86, 312, 33], [-97, 280, 21], [97, 280, 21], [0, 344, 74]],
  main: [[-70, 346, 35], [-34, 375, 38], [14, 384, 41], [57, 364, 37], [86, 334, 26], [-92, 330, 23]],
  fringe: [[-62, 341, 24], [-27, 350, 26], [12, 352, 27], [49, 345, 25]],
} as const;
/** Three fingers and a thumb, as cartoon hands have. Folded, they make a mitten. */
export const FINGERS = [{ x: -9, a: -27, l: 13 }, { x: 0, a: 0, l: 16 }, { x: 9, a: 27, l: 12.5 }];

type Cubic = [number, number, number, number, number, number];
/** Half an outline, as a start and curves: head and jumper are these, spun round in 3D and mirrored in 2D. */
export const SKULL: { from: [number, number]; curves: Cubic[] } = { from: [0, 188], curves: [[62, 188, 97, 222, 97, 280], [97, 334, 58, 358, 0, 358]] };
export const TORSO: { from: [number, number]; curves: Cubic[] } = { from: [0, 74], curves: [[16, 74, 32, 74, 48, 74], [64, 74, 73, 82, 72, 98], [70, 115, 69, 133, 67, 150], [65, 174, 58, 192, 40, 196], [26, 198, 14, 198, 0, 198]] };

const cubic = (a: number, b: number, c: number, d: number, t: number) => (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * c + t ** 3 * d;
export function sample(o: typeof SKULL, per = 14): [number, number][] {
  const out: [number, number][] = [o.from];
  let [x, y] = o.from;
  for (const [a, b, c, d, e, g] of o.curves) {
    for (let i = 1; i <= per; i++) out.push([cubic(x, a, c, e, i / per), cubic(y, b, d, g, i / per)]);
    [x, y] = [e, g];
  }
  return out;
}
/** Both halves as one closed path. `flip` turns a height into the drawing's own y. */
export function mirrored(o: typeof SKULL, flip: (y: number) => number): string {
  const n = (v: number) => v.toFixed(2), ends = [o.from, ...o.curves.map((c) => [c[4], c[5]] as [number, number])];
  const right = o.curves.map((c) => `C${n(c[0])} ${n(flip(c[1]))} ${n(c[2])} ${n(flip(c[3]))} ${n(c[4])} ${n(flip(c[5]))}`).join("");
  const left = [...o.curves].reverse().map((c, i) => { const to = ends[o.curves.length - 1 - i]; return `C${n(-c[2])} ${n(flip(c[3]))} ${n(-c[0])} ${n(flip(c[1]))} ${n(-to[0])} ${n(flip(to[1]))}`; }).join("");
  return `M${n(o.from[0])} ${n(flip(o.from[1]))}${right}${left}Z`;
}

/** How far forward his front is at a place, for things that lie on it. */
const table = (o: typeof SKULL) => sample(o, 24).sort((a, b) => a[1] - b[1]);
function radius(t: [number, number][], y: number): number {
  if (y <= t[0][1] || y >= t[t.length - 1][1]) return 0;
  const i = t.findIndex((p) => p[1] > y), a = t[i - 1], b = t[i];
  return a[0] + ((b[0] - a[0]) * (y - a[1])) / Math.max(1e-6, b[1] - a[1]);
}
export const HEAD_DEPTH = 0.9, BODY_DEPTH = 0.82;
const head = table(SKULL), body = table(TORSO);
export const faceZ = (x: number, y: number) => HEAD_DEPTH * Math.sqrt(Math.max(0, radius(head, y) ** 2 - x * x));
export const chestZ = (x: number, y: number) => BODY_DEPTH * Math.sqrt(Math.max(0, radius(body, y) ** 2 - x * x));

const mid = (a: P3, b: P3, t: number): P3 => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t });
/** One arm as a single bend: shoulder, the point that pulls it round the elbow, and hand. A hand is never inside his jumper. */
export function arm(r: Rig, s: "a" | "b", lift = 0): { from: P3; pull: P3; to: P3 } {
  const side = s === "a" ? -1 : 1, x = s === "a" ? r.ax : r.bx, y = (s === "a" ? r.ay : r.by) + lift, z = s === "a" ? r.az : r.bz;
  const to = { x, y, z: Math.max(z, y < 200 ? chestZ(x, y) + 14 : 0) }, from = { x: SHOULDER.x * side, y: SHOULDER.y, z: 0 }, e = elbow(to, side), through = mid(mid(from, to, 0.5), e, 0.88);
  return { from, to, pull: { x: 2 * through.x - (from.x + to.x) / 2, y: 2 * through.y - (from.y + to.y) / 2, z: 2 * through.z - (from.z + to.z) / 2 } };
}
