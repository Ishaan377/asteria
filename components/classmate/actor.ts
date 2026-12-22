/**
 * How the classmate moves, with nothing about how he is drawn. Every frame the actor hands out one set of numbers (a
 * `Rig`), and the flat drawing and the 3D model both follow it, so they always do the same thing.
 *
 * Space: his feet are at 0, 0 and he is about 410 units tall. x runs to the right of the screen, y up, z towards you.
 * Arm "a" is the one on the left of the screen, "b" the one on the right. Angles are in degrees.
 */
const REST = {
  /** Whole body: sideways shift, height off the ground, lean, turn, and how squashed he is (1 is a deep crouch). */
  x: 0, y: 0, lean: 0, twist: 0, squash: 0, shrug: 0,
  /** Head: turn (+ is towards the right of the screen), nod (+ is up), tilt (+ is clockwise). */
  yaw: 0, nod: 0, tilt: 0,
  /** Hands, and how far each is opened: 0 a loose fist, 1 spread fingers. `Point` is the first finger alone. */
  ax: -45, ay: 146, az: 30, aSpread: 0, aPoint: 0, aTurn: 0,
  bx: 45, by: 146, bz: 30, bSpread: 0, bPoint: 0, bTurn: 0,
  /** Face. Eyes look within -1 to 1. Lids: 1 is open, 0 closed, 1.2 wide. `joy` lifts the lower lids into a smile. */
  lookX: 0, lookY: 0, lidA: 1, lidB: 1, joy: 0, pupil: 1,
  browA: 0, browB: 0, slantA: 0, slantB: 0,
  open: 0, wide: 0, smile: 0.6, wobble: 0, blush: 0.5,
  /** Glasses slipped down his nose, in units. */
  slip: 0,
  /** The loose curl on top: bent into a question mark, or shot straight up like an exclamation mark. */
  hook: 0, spike: 0,
};
export type Rig = typeof REST & {
  /** 0 to 1 and back, the breath. */ breath: number;
  /** The tuft of hair, bending after his head moves. */ tuft: number;
  /** How lit the little mark over his head is, and which one. */ mark: number; sign: Sign;
};
export type Sign = "" | "star";
type Channel = keyof typeof REST;
const CHANNELS = Object.keys(REST) as Channel[];

export type PoseName = "hello" | "listen" | "ask" | "think" | "unclear" | "surprised" | "gotit" | "shy";
type Pose = Partial<Record<Channel, number>> & { sign?: Sign };

export const POSES: Record<PoseName, Pose> = {
  /** Waving. The other hand never lets go of the backpack strap. */
  hello: { lean: 3, twist: 5, yaw: 3, tilt: 7, bx: 139, by: 258, bz: 24, bSpread: 1, browA: 6, browB: 6, open: 0.7, wide: 0.5, smile: 1, blush: 0.8 },
  /** How he waits: both hands on his straps, all ears. */
  listen: { nod: 2, tilt: -4, smile: 0.7, blush: 0.5 },
  /** A question. Shyness forgotten, he leans in with one finger up. */
  ask: { lean: 7, twist: -7, yaw: -5, nod: 3, tilt: -9, x: -4, bx: 114, by: 204, bz: 34, bPoint: 1, bTurn: -4, browA: 10, browB: 8, slantA: -6, slantB: 6, pupil: 1.1, open: 0.55, wide: 0.05, smile: 0.7, blush: 0.6, hook: 1 },
  /** Working it out: hand on his chin, eyes on the ceiling. */
  think: { lean: -4, twist: -6, yaw: 10, nod: 7, tilt: 6, ax: 14, ay: 132, az: 44, bx: 47, by: 197, bz: 64, bPoint: 1, bTurn: 30, lookX: 0.6, lookY: 0.8, browA: 10, browB: 0, slantA: -8, slantB: 12, lidB: 0.82, smile: 0.05, wide: -0.4, wobble: 0.1, blush: 0.35 },
  /** Lost: scratching his head. */
  unclear: { lean: -5, twist: 4, yaw: -6, nod: -2, tilt: -14, ax: -82, ay: 122, az: 40, aSpread: 0.9, aTurn: -46, bx: 112, by: 288, bz: 8, bSpread: 0.5, bTurn: -34, lookX: -0.35, lookY: -0.12, browA: 11, browB: -4, slantA: -14, slantB: -16, lidB: 0.62, smile: -0.4, wobble: 1, blush: 0.4, hook: 1 },
  /** He did not see that coming. */
  surprised: { nod: 5, shrug: 6, ax: -110, ay: 214, az: 34, aSpread: 1, aTurn: -10, bx: 110, by: 214, bz: 34, bSpread: 1, bTurn: 10, browA: 17, browB: 17, slantA: -4, slantB: 4, pupil: 0.62, open: 0.95, wide: -0.55, smile: 0, blush: 0.5, spike: 1 },
  /** It clicked. */
  gotit: { nod: 7, tilt: 4, shrug: 5, ax: -33, ay: 178, az: 56, bx: 33, by: 178, bz: 56, browA: 10, browB: 10, joy: 1, open: 1, wide: 0.75, smile: 1, blush: 1, sign: "star" },
  /** Caught out: he missed the class again. */
  shy: { lean: -2, twist: -9, yaw: -10, nod: -9, tilt: 8, shrug: 5, ax: -17, ay: 142, az: 56, aPoint: 1, aTurn: 74, bx: 17, by: 142, bz: 56, bPoint: 1, bTurn: -74, lookX: 0.6, lookY: -0.55, browA: 6, browB: 6, slantA: -13, slantB: 13, lidA: 0.78, lidB: 0.78, smile: 0.4, wide: -0.15, wobble: 0.35, blush: 1 },
};

/** Stiffness and damping by part. The eyes get there first, then the head, then the body, then the hands. */
const PARTS: { of: Channel[]; w: number; z: number; wait: number }[] = [
  { of: ["lookX", "lookY"], w: 30, z: 1, wait: 0 },
  { of: ["lidA", "lidB", "joy", "pupil"], w: 26, z: 0.9, wait: 0.03 },
  { of: ["browA", "browB", "slantA", "slantB"], w: 20, z: 0.62, wait: 0.03 },
  { of: ["open", "wide", "smile", "wobble"], w: 22, z: 0.85, wait: 0.06 },
  { of: ["yaw", "nod", "tilt"], w: 11.5, z: 0.66, wait: 0.07 },
  { of: ["x", "lean", "twist", "shrug"], w: 9.5, z: 0.7, wait: 0.1 },
  { of: ["y", "squash"], w: 17, z: 0.42, wait: 0 },
  // Up and down and side to side at slightly different speeds, so a hand swings through an arc instead of a ruler line.
  { of: ["bx", "bSpread", "bPoint"], w: 12.5, z: 0.74, wait: 0.1 },
  { of: ["by", "bz"], w: 10.6, z: 0.7, wait: 0.1 },
  { of: ["ax", "aSpread", "aPoint"], w: 12, z: 0.74, wait: 0.16 },
  { of: ["ay", "az"], w: 10.2, z: 0.7, wait: 0.16 },
  { of: ["aTurn", "bTurn"], w: 13, z: 0.6, wait: 0.12 },
  { of: ["blush"], w: 4, z: 1, wait: 0 },
  { of: ["slip"], w: 9, z: 0.8, wait: 0 },
  { of: ["hook", "spike"], w: 17, z: 0.45, wait: 0.12 },
];
const SPRING = Object.fromEntries(PARTS.flatMap((p) => p.of.map((c) => [c, p]))) as Record<Channel, (typeof PARTS)[number]>;

/** A small habit he falls into while waiting. `at` runs from 0 to 1 over its length. */
type Habit = { name: string; length: number; at: (t: number, r: Record<Channel, number>) => void };
const bell = (t: number, a: number, b: number) => (t <= a || t >= b ? 0 : Math.sin(((t - a) / (b - a)) * Math.PI) ** 2);
/** Up over the first part, held, and down over the last. */
const hold = (t: number, a: number, b: number, c: number, d: number) => { const s = (x: number) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); }; return s((t - a) / (b - a)) * (1 - s((t - c) / (d - c))); };

export const HABITS: Habit[] = [
  { name: "glasses", length: 2.6, at: (t, r) => {
    const up = hold(t, 0.12, 0.34, 0.6, 0.84);
    r.slip += 6 * (1 - hold(t, 0.42, 0.5, 2, 3)) * (t < 0.5 ? Math.min(1, t * 7) : 1);
    r.bx += (10 - r.bx) * up; r.by += (250 - r.by) * up; r.bz += (112 - r.bz) * up;
    r.bPoint += up; r.nod += 4 * bell(t, 0.36, 0.66); r.lidA -= 0.25 * bell(t, 0.4, 0.62); r.lidB -= 0.25 * bell(t, 0.4, 0.62);
  } },
  { name: "look round", length: 3.8, at: (t, r) => {
    const left = hold(t, 0.05, 0.16, 0.38, 0.48), right = hold(t, 0.46, 0.58, 0.78, 0.92);
    r.yaw += -22 * left + 20 * right; r.lookX += -0.8 * left + 0.75 * right; r.tilt += 4 * left - 3 * right; r.browA += 6 * (left + right); r.browB += 6 * (left + right); r.smile -= 0.35 * (left + right);
  } },
  { name: "rock", length: 3.2, at: (t, r) => {
    const s = Math.sin(t * Math.PI * 4) * hold(t, 0, 0.15, 0.85, 1);
    r.lean += 4 * s; r.x += 4 * s; r.tilt -= 3 * s; r.squash += 0.06 * Math.abs(s);
  } },
  { name: "bounce", length: 1.5, at: (t, r) => { r.squash += 0.2 * bell(t, 0, 0.4) + 0.14 * bell(t, 0.46, 0.84); r.y += 7 * bell(t, 0.22, 0.55); r.smile += 0.2 * bell(t, 0.1, 0.9); } },
];

/** The same numbers every time for the same seed, so a still can be repeated and a test can't flicker. */
function dice(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Actor {
  pose: PoseName;
  /** Seconds in this pose. */
  since = 0;
  private now = {} as Record<Channel, number>;
  private speed = {} as Record<Channel, number>;
  private from = {} as Record<Channel, number>;
  private roll: () => number;
  private clock = 0;
  private blink = 0; private nextBlink = 1.4; private twice = false;
  private dart = { x: 0, y: 0, next: 0.8 };
  private habit: { h: Habit; t: number } | null = null; private nextHabit = 5;
  private hair = { at: 0, v: 0, last: 0 };
  private gaze: { x: number; y: number } | null = null;
  private mark = 0; private sign: Sign = "";

  constructor(pose: PoseName = "listen", seed = 7, /** Reduced motion: he changes pose, but nothing sways, blinks or bounces. */ public still = false) {
    this.pose = pose;
    this.roll = dice(seed);
    for (const c of CHANNELS) {
      this.now[c] = this.from[c] = POSES[pose][c] ?? REST[c];
      this.speed[c] = 0;
    }
    this.sign = POSES[pose].sign ?? "";
    this.mark = this.sign ? 1 : 0;
  }

  /** Move to another pose. Safe at any moment: every part carries on from where it is and how fast it was going. */
  go(pose: PoseName) {
    if (pose === this.pose) return;
    this.from = { ...this.now };
    this.pose = pose;
    this.since = 0;
    this.habit = null;
    this.nextHabit = 4 + this.roll() * 4;
    if (this.still) return;
    // A blink and a small dip as he changes his mind, then up into it. The bigger the news, the bigger the jump.
    this.blink = Math.max(this.blink, 0.001);
    this.speed.squash += pose === "surprised" || pose === "gotit" ? 7 : 2.6;
    if (pose === "surprised") this.speed.y += 250;
    if (pose === "gotit") this.speed.y += 210;
  }

  /** Where to look, from -1 to 1 each way, or null to look ahead. Only when the pose isn't looking somewhere itself. */
  look(x: number | null, y = 0) {
    this.gaze = x === null ? null : { x: Math.max(-1, Math.min(1, x)), y: Math.max(-1, Math.min(1, y)) };
  }

  step(dt: number): Rig {
    dt = Math.min(0.05, dt);
    this.clock += dt;
    this.since += dt;
    const t = this.clock, s = this.since, alive = this.still ? 0 : 1, want = { ...REST, ...POSES[this.pose] } as Record<Channel, number>;

    // What each pose goes on doing while it is held.
    if (alive) this.busy(want, s, t);
    if (this.gaze) {
      const own = Math.min(1, Math.abs(want.lookX) + Math.abs(want.lookY)), free = 1 - own;
      want.lookX += this.gaze.x * 0.75 * free;
      want.lookY += this.gaze.y * 0.6 * free;
      want.yaw += this.gaze.x * 9 * free;
      want.nod += this.gaze.y * 5 * free;
    }

    // Springs, in small even steps so a slow frame can't shake him to bits.
    const steps = Math.max(1, Math.ceil(dt / 0.008)), h = dt / steps;
    for (let i = 0; i < steps; i++)
      for (const c of CHANNELS) {
        const p = SPRING[c], goal = s < p.wait && alive ? this.from[c] : want[c];
        this.speed[c] += (p.w * p.w * (goal - this.now[c]) - 2 * p.z * p.w * this.speed[c]) * h;
        this.now[c] += this.speed[c] * h;
      }
    if (this.now.y < 0) {
      // Landing: what was falling turns into a crouch.
      this.speed.squash += Math.min(6, -this.speed.y * 0.03);
      this.now.y = 0;
      this.speed.y = Math.max(0, -this.speed.y * 0.12);
    }

    const r = { ...this.now } as Rig;
    if (alive) this.live(r, dt, t);
    r.breath = alive * (0.5 - 0.5 * Math.cos((t * 2 * Math.PI) / 3.7));

    // The tuft lags behind the head like a spring in a breeze.
    const head = r.tilt * 1.4 + r.yaw * 0.9 + r.lean + r.x * 0.8, push = (head - this.hair.last) / Math.max(dt, 1e-3) + this.speed.y * 0.05;
    this.hair.last = head;
    for (let i = 0; i < steps; i++) {
      this.hair.v += (-190 * this.hair.at - 7.5 * this.hair.v - push * 5.5 * alive) * h;
      this.hair.at += this.hair.v * h;
    }
    r.tuft = Math.max(-34, Math.min(34, this.hair.at)) + (this.pose === "surprised" ? 0 : Math.sin(t * 1.7) * 2.2 * alive);

    const sign = POSES[this.pose].sign ?? "", show = sign && s > 0.18 ? 1 : 0;
    if (sign && show) this.sign = sign;
    this.mark += (show - this.mark) * (1 - Math.exp(-dt * (show ? 12 : 16)));
    r.mark = this.still && sign ? 1 : this.mark < 0.01 ? 0 : this.mark;
    r.sign = this.sign;
    return r;
  }

  /** The part of a pose that never stops: the wave, the scratching, the tapping finger. */
  private busy(w: Record<Channel, number>, s: number, t: number) {
    switch (this.pose) {
      case "hello": {
        // Three good waves, then smaller and smaller, then a fresh one: nobody has waved back yet.
        const round = s % 6.4, big = round < 2.3 ? 1 : Math.max(0.12, 1 - (round - 2.3) / 1.3), swing = Math.sin(s * 11.5);
        w.bTurn += 21 * swing * big; w.bx += 8 * swing * big; w.by += 3 * Math.cos(s * 23) * big; w.tilt += 1.6 * Math.sin(s * 5.7) * big; w.lean += 0.9 * swing * big;
        break;
      }
      case "ask":
        w.bTurn += 7 * Math.sin(s * 4.6) * Math.exp(-(s % 5) * 0.7); w.by += 4 * bell(s % 5, 0.5, 1.1); w.lean += 1.2 * Math.sin(t * 1.3);
        w.open *= 0.55 + 0.45 * Math.abs(Math.sin(Math.min(s, 1.7) * 8.5)); // Talking, for as long as a short question takes.
        break;
      case "think": {
        // Eyes wander over the ceiling, and a finger taps his chin.
        const beat = (s + 0.4) % 3.4;
        w.bPoint -= 0.35 * (bell(beat, 0, 0.22) + bell(beat, 0.26, 0.48)); w.by -= 3 * (bell(beat, 0, 0.22) + bell(beat, 0.26, 0.48));
        w.lookX += 0.5 * Math.sin(s * 0.9) - 0.35; w.lookY += 0.12 * Math.sin(s * 1.7); w.yaw += 5 * Math.sin(s * 0.9 - 0.4); w.smile += 0.12 * Math.sin(s * 0.7);
        break;
      }
      case "unclear": {
        const beat = s % 3.1, scratch = beat < 1.35 ? 1 : 0;
        w.bx += 5 * Math.sin(s * 21) * scratch; w.by += 4 * Math.cos(s * 21) * scratch; w.tilt += 5 * Math.sin(s * 0.95) + 3; w.lookX += 0.4 * Math.sin(s * 0.95); w.aTurn += 6 * Math.sin(s * 1.5);
        break;
      }
      case "surprised": {
        const calm = Math.min(1, s / 1.6);
        w.lidA -= 0.1 * calm; w.lidB -= 0.1 * calm; w.open -= 0.42 * calm; w.pupil += 0.2 * calm; w.shrug -= 3 * calm; w.ay -= 9 * calm; w.by -= 9 * calm;
        w.ax += Math.sin(s * 34) * 1.4 * (1 - calm); w.bx += Math.sin(s * 34 + 1) * 1.4 * (1 - calm);
        break;
      }
      case "gotit": {
        // Two happy hops, then he opens his eyes and beams at you. It stays funny, so they squeeze shut again now and then.
        const again = hold((s + 0.6) % 4.6, 3, 3.2, 3.9, 4.15), beam = Math.min(1, Math.max(0, (s - 1.25) / 0.3)) * (1 - again), hop = s < 1.3 ? 1 : 0.22 + 0.4 * again, beat = (s * 2.1) % 1;
        w.joy = 1 - 0.93 * beam; w.squash += 0.17 * bell(beat, 0, 0.45) * hop; w.y += 13 * bell(beat, 0.3, 0.95) * hop; w.tilt += 4 * Math.sin(s * 6.6) * hop; w.open -= 0.25 * beam; w.nod += 4 * Math.sin(s * 13.2) * hop;
        break;
      }
      case "shy": {
        const beat = (s * 1.15) % 1, tap = bell(beat, 0, 0.5);
        w.ax -= 5 * tap; w.bx += 5 * tap; w.x += 3 * Math.sin(s * 1.6); w.lean += 1.8 * Math.sin(s * 1.6);
        // Now and then he risks a glance at you.
        const peek = hold(s % 4.4, 2.2, 2.45, 3.3, 3.6);
        w.lookX -= 0.5 * peek; w.lookY += 0.5 * peek; w.nod += 5 * peek; w.yaw += 6 * peek; w.smile += 0.2 * peek;
        break;
      }
      case "listen": {
        const nodding = (s % 5.2) - 2.4;
        w.nod += 3.6 * (bell(nodding, 0, 0.42) + 0.7 * bell(nodding, 0.46, 0.86));
        break;
      }
    }
    if (this.pose === "listen" || this.pose === "ask") {
      if (!this.habit && s > this.nextHabit) this.habit = { h: HABITS[Math.floor(this.roll() * HABITS.length)], t: 0 };
    }
    if (this.habit) this.habit.h.at(Math.min(1, this.habit.t / this.habit.h.length), w);
  }

  /** Blinks, tiny eye movements and shifting his weight: never at rest, never busy. */
  private live(r: Rig, dt: number, t: number) {
    if (this.habit && (this.habit.t += dt) > this.habit.h.length) {
      this.habit = null;
      this.nextHabit = this.since + 6 + this.roll() * 6;
    }
    if (this.blink > 0) {
      this.blink += dt;
      const b = this.blink, shut = b < 0.065 ? b / 0.065 : b < 0.1 ? 1 : Math.max(0, 1 - (b - 0.1) / 0.12);
      r.lidA *= 1 - shut; r.lidB *= 1 - shut; r.browA -= 1.5 * shut; r.browB -= 1.5 * shut;
      if (b > 0.23) {
        this.blink = this.twice ? 0.001 : 0;
        this.twice = false;
        this.nextBlink = t + 1.9 + this.roll() * 3.4;
      }
    } else if (t > this.nextBlink) {
      this.blink = 0.001;
      this.twice = this.roll() < 0.2;
    }
    if (t > this.dart.next) this.dart = { x: (this.roll() - 0.5) * 0.2, y: (this.roll() - 0.5) * 0.14, next: t + 0.7 + this.roll() * 1.7 };
    r.lookX += this.dart.x; r.lookY += this.dart.y;
    const drift = Math.sin(t * 0.83) + 0.6 * Math.sin(t * 1.37 + 1.1);
    r.x += 1.5 * drift; r.lean += 0.7 * drift; r.tilt -= 0.8 * drift + 0.6 * Math.sin(t * 0.61); r.yaw += 1.3 * Math.sin(t * 0.47 + 2);
    r.nod += 0.7 * Math.sin((t * 2 * Math.PI) / 3.7 - 0.7);
  }
}

/** A still of a pose, some seconds in. */
export function still(pose: PoseName, seconds = 1.4, seed = 7): Rig {
  const a = new Actor(pose, seed);
  let r = a.step(0);
  for (let t = 0; t < seconds; t += 1 / 60) r = a.step(1 / 60);
  return r;
}

export type P3 = { x: number; y: number; z: number };
export const SHOULDER = { x: 50, y: 172 }, UPPER = 47, LOWER = 45;
/**
 * Where the elbow goes for a hand to reach a place. It points outwards, down and a little back, as elbows do. Arms
 * stretch a little past their length when they have to, as drawn ones do.
 */
export function elbow(hand: P3, side: -1 | 1): P3 {
  const s = { x: SHOULDER.x * side, y: SHOULDER.y, z: 0 }, d = { x: hand.x - s.x, y: hand.y - s.y, z: hand.z - s.z }, far = Math.max(1, Math.hypot(d.x, d.y, d.z));
  const k = Math.max(1, far / (UPPER + LOWER - 1)), u = UPPER * k, l = LOWER * k, along = Math.max(-u, Math.min(u, (u * u - l * l + far * far) / (2 * far))), off = Math.sqrt(Math.max(0, u * u - along * along));
  const n = { x: d.x / far, y: d.y / far, z: d.z / far }, pole = { x: 0.72 * side, y: -0.66, z: -0.2 }, dot = pole.x * n.x + pole.y * n.y + pole.z * n.z;
  const p = { x: pole.x - n.x * dot, y: pole.y - n.y * dot, z: pole.z - n.z * dot }, len = Math.max(1e-4, Math.hypot(p.x, p.y, p.z));
  return { x: s.x + n.x * along + (p.x / len) * off, y: s.y + n.y * along + (p.y / len) * off, z: s.z + n.z * along + (p.z / len) * off };
}

/** The loose curl, from its root up: at rest, as a question mark, and as an exclamation mark. */
const CURL = { rest: [[0, 0], [-2, 9], [0, 19], [8, 27], [18, 28], [26, 21]], hook: [[0, 0], [1, 12], [13, 23], [19, 37], [6, 51], [-14, 43]], spike: [[0, 0], [0, 10], [0, 21], [0, 32], [0, 43], [0, 54]] };
/** Six points of the curl, and how big the dot under it is. As a mark it floats clear of the dot. */
export function curl(r: Pick<Rig, "hook" | "spike">): { points: [number, number][]; dot: number } {
  const h = Math.max(0, Math.min(1.25, r.hook)), s = Math.max(0, Math.min(1.25, r.spike)), mark = Math.min(1, h + s), base = 1 - mark;
  return { dot: 8.5 * mark, points: CURL.rest.map(([x, y], i) => [x * base + CURL.hook[i][0] * h + CURL.spike[i][0] * s, y * base + CURL.hook[i][1] * h + CURL.spike[i][1] * s + 21 * mark]) };
}
