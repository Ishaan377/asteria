/**
 * One star at a time strains towards the pointer, held back by its own links. Those links are ropes: they pull when
 * stretched, hang loose when their ends come together, and twang when let go. The stars they are tied to are posts:
 * they give a few pixels at the very end of a hard pull. Everything past them is fixed, so the map keeps its shape.
 * All of it is measured from where the stars rest, so with no pointer near the map is exactly the map.
 */
export type Vec = { x: number; y: number };
/** `x, y`: how far the star has been pulled from its place. `live`: held by the pointer, or still swinging after it. */
export type Bob = { x: number; y: number; vx: number; vy: number; live: boolean; grip: number; mass: number };
/** `bow`: how far the middle of the rope stands off the straight line. `strain`: 0 at rest, 1 when pulled hard. */
export type Rope = { a: number; b: number; rest: Vec; length: number; bow: number; swing: number; speed: number; strain: number };

/** Distances are in pixels on screen, stiffness and damping per second. */
export const FEEL = {
  /** The pointer takes hold of a star this close, and loses it out here. The gap between is where tension builds. */
  grab: 96, lose: 146,
  /** The furthest a held star will strain from its place, and how long the pull takes to come on. */
  give: 68, grip: 0.05,
  /** A pointer passing quicker than this (pixels a second) takes hold of nothing. */
  quick: 1500,
  /** Held: quick to follow. Free: loose enough to overshoot a few times. */
  held: 1050, heldDrag: 19, free: 420, freeDrag: 8.2,
  /** The star's own ropes, when stretched. */
  rope: 300,
  /** The stars at the other end: stiff, never swinging. They start to give at `from` and are done at `full`. */
  post: 900, postDrag: 58, tug: 5, from: 35, full: 52,
  string: 1700, stringDrag: 9.5, slack: 34,
};
const STEP = 1 / 240;
const ramp = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export class Reins {
  bobs: Bob[];
  ropes: Rope[];
  /** The one star the pointer has. */
  held: number | null = null;
  private tied: Set<number>[];
  private mid: Vec[];
  private last: Vec | null = null;
  private pace = 0;

  constructor(points: Vec[], links: [number, number][]) {
    this.tied = points.map(() => new Set<number>());
    for (const [a, b] of links) {
      this.tied[a].add(b);
      this.tied[b].add(a);
    }
    // A concept that carries more links is heavier, so it swings a little slower.
    this.bobs = this.tied.map((t) => ({ x: 0, y: 0, vx: 0, vy: 0, live: false, grip: 0, mass: 0.85 + Math.min(7, t.size) * 0.07 }));
    this.ropes = links.map(([a, b]) => {
      const rest = { x: points[b].x - points[a].x, y: points[b].y - points[a].y };
      return { a, b, rest, length: Math.hypot(rest.x, rest.y) || 1, bow: 0, swing: 0, speed: 0, strain: 0 };
    });
    this.mid = links.map(() => ({ x: 0, y: 0 }));
  }

  /**
   * Move on by `ms`. `reach[i]` is the way from star i's own place to the pointer, or null with no pointer. `unit` is
   * how much of the map one pixel covers. Returns whether anything is still moving.
   */
  step(ms: number, reach: (Vec | null)[], unit = 1): boolean {
    this.choose(ms, reach, unit);
    if (this.held === null && this.resting(unit)) return this.settle();
    const { bobs, held } = this;
    // It gives easily at first, then less and less.
    const goal = { x: 0, y: 0 }, to = held === null ? null : reach[held];
    if (to) {
      const d = Math.max(0.001, Math.hypot(to.x, to.y) / unit), k = (FEEL.give * (1 - Math.exp(-d / FEEL.give))) / d;
      goal.x = to.x * k;
      goal.y = to.y * k;
    }
    // A star tied to the held one stops swinging and stands firm for it.
    if (held !== null) for (const i of this.tied[held]) bobs[i].live = false;
    const steps = Math.max(1, Math.round(Math.min(64, ms) / 1000 / STEP)), h = Math.min(64, ms) / 1000 / steps;
    for (let n = 0; n < steps; n++) this.advance(h, goal, unit);
    return true;
  }

  /** Which star the pointer has. It keeps the one it caught until another is clearly nearer or it has gone too far. */
  private choose(ms: number, reach: (Vec | null)[], unit: number) {
    const far = (i: number) => (reach[i] ? Math.hypot(reach[i]!.x, reach[i]!.y) / unit : Infinity);
    const now = reach[0] ?? null;
    const speed = now && this.last ? (Math.hypot(now.x - this.last.x, now.y - this.last.y) / unit / Math.max(1, ms)) * 1000 : 0;
    this.pace += (speed - this.pace) * (1 - Math.exp(-ms / 35));
    this.last = now;
    if (this.held !== null && far(this.held) >= FEEL.lose) this.held = null;
    if (this.pace > FEEL.quick) return;
    let near = -1;
    for (let i = 0; i < reach.length; i++) if (far(i) < FEEL.grab && (near < 0 || far(i) < far(near))) near = i;
    if (near < 0 || near === this.held || (this.held !== null && far(near) > far(this.held) * 0.8)) return;
    this.held = near;
    this.bobs[near].live = true;
  }

  private advance(h: number, goal: Vec, unit: number) {
    const { bobs, ropes, held } = this;
    const force = bobs.map(() => ({ x: 0, y: 0 })), tug = bobs.map(() => ({ x: 0, y: 0 }));
    ropes.forEach((r, i) => {
      const a = bobs[r.a], b = bobs[r.b], loose = a.live || b.live;
      const dx = r.rest.x + b.x - a.x, dy = r.rest.y + b.y - a.y, len = Math.hypot(dx, dy) || 1, taut = loose ? Math.max(0, len - r.length) : 0;
      for (const [me, other, from, sign] of [[a, r.b, r.a, 1], [b, r.a, r.b, -1]] as const) {
        if (!me.live) continue;
        // The rope holds the star back...
        force[from].x += (sign * FEEL.rope * taut * dx) / len;
        force[from].y += (sign * FEEL.rope * taut * dy) / len;
        if (bobs[other].live) continue;
        // ...and only a hard pull is felt at the other end.
        const hard = FEEL.tug * unit * ramp(FEEL.from, FEEL.full, Math.hypot(me.x, me.y) / unit) * Math.min(1, taut / (10 * unit));
        tug[other].x -= (sign * hard * dx) / len;
        tug[other].y -= (sign * hard * dy) / len;
      }
      r.strain += (Math.min(1, taut / (30 * unit)) - r.strain) * (1 - Math.exp(-h / 0.03));

      // The middle of the rope has weight of its own: it lags when an end is jerked, and hangs when the ends come close.
      const nx = -dy / len, ny = dx / len, was = this.mid[i], now = { x: (a.vx + b.vx) / 2, y: (a.vy + b.vy) / 2 };
      const spare = loose ? Math.max(0, r.length - len) : 0, hang = -Math.sign(ny || 1) * Math.max(0.45, Math.abs(ny)) * Math.min(r.length * 0.2, 0.52 * Math.sqrt(0.375 * r.length * spare));
      if (loose) r.speed -= (now.x - was.x) * nx + (now.y - was.y) * ny;
      r.speed += (FEEL.string * (1 + 1.6 * r.strain) * (hang - r.swing) - (loose ? FEEL.stringDrag : 45) * r.speed) * h;
      r.swing += r.speed * h;
      // A rope is only so long: however hard it is jerked, it can't stand further off than this.
      const most = Math.min(r.length * 0.18, FEEL.slack * unit);
      r.bow = most * Math.tanh(r.swing / most);
      this.mid[i] = now;
    });
    bobs.forEach((b, i) => {
      const mine = i === held;
      b.grip = mine ? b.grip + (1 - b.grip) * (1 - Math.exp(-h / FEEL.grip)) : 0;
      const to = mine ? { x: goal.x * b.grip, y: goal.y * b.grip } : b.live ? { x: 0, y: 0 } : tug[i];
      const stiff = mine ? FEEL.free + (FEEL.held - FEEL.free) * b.grip : b.live ? FEEL.free : FEEL.post, drag = mine ? FEEL.heldDrag : b.live ? FEEL.freeDrag : FEEL.postDrag;
      b.vx += ((stiff * (to.x - b.x) - drag * b.vx + force[i].x) / b.mass) * h;
      b.vy += ((stiff * (to.y - b.y) - drag * b.vy + force[i].y) / b.mass) * h;
      b.x += b.vx * h;
      b.y += b.vy * h;
    });
  }

  private resting(unit: number) {
    return this.bobs.every((b) => Math.hypot(b.x, b.y) < 0.12 * unit && Math.hypot(b.vx, b.vy) < 2 * unit) && this.ropes.every((r) => Math.abs(r.swing) < 0.12 * unit && Math.abs(r.speed) < 4 * unit);
  }
  /** Exactly in place, not nearly. */
  private settle() {
    for (const b of this.bobs) {
      b.x = b.y = b.vx = b.vy = b.grip = 0;
      b.live = false;
    }
    this.ropes.forEach((r, i) => {
      r.bow = r.swing = r.speed = r.strain = 0;
      this.mid[i] = { x: 0, y: 0 };
    });
    return false;
  }
  /** Let go at once, without the swing (reduced motion, or the map opening something else). */
  still() {
    this.held = null;
    this.settle();
  }
}
