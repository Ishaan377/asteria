import { describe, expect, it } from "vitest";
import { Actor, curl, POSES, still, type PoseName, type Rig } from "./actor";
import { arm, chestZ, faceZ, mirrored, sample, SKULL, TORSO } from "./build";
import { eyeShape, mouthShape } from "./face";

const names = Object.keys(POSES) as PoseName[], numbers = (r: Rig) => Object.entries(r).filter((e): e is [string, number] => typeof e[1] === "number");
const run = (a: Actor, seconds: number, each: (r: Rig) => void = () => {}) => { let r = a.step(0); for (let t = 0; t < seconds; t += 1 / 60) each((r = a.step(1 / 60))); return r; };

describe("the classmate's movement", () => {
  // Breaks if a pose change ever snaps, flings a hand across the screen, or leaves a number that isn't one.
  it("goes from any pose to any other without a jump, even when interrupted half-way", () => {
    for (const from of names)
      for (const to of names) {
        const a = new Actor(from, 3);
        let last = run(a, 0.9);
        const check = (r: Rig) => {
          for (const [k, v] of numbers(r)) expect(Number.isFinite(v), `${from} to ${to}: ${k}`).toBe(true);
          for (const hand of ["a", "b"] as const) expect(Math.hypot(r[`${hand}x`] - last[`${hand}x`], r[`${hand}y`] - last[`${hand}y`]), `${from} to ${to}`).toBeLessThan(26);
          expect(Math.abs(r.tilt - last.tilt)).toBeLessThan(6);
          expect(r.y).toBeGreaterThanOrEqual(0);
          last = r;
        };
        a.go(to);
        run(a, 0.2, check);
        a.go(from);
        run(a, 0.3, check);
        a.go(to);
        run(a, 1, check);
      }
  });

  it("gets to the pose it was asked for", () => {
    const a = new Actor("listen", 5);
    a.go("think");
    const r = run(a, 1.2);
    expect(Math.hypot(r.bx - POSES.think.bx!, r.by - POSES.think.by!)).toBeLessThan(8);
    expect(r.lookY).toBeGreaterThan(0.5);
  });

  it("is never quite still, and blinks", () => {
    const lids: number[] = [], leans = new Set<string>();
    run(new Actor("listen", 9), 9, (r) => { lids.push(r.lidA); leans.add(r.lean.toFixed(2)); });
    expect(Math.min(...lids)).toBeLessThan(0.1);
    expect(lids.filter((l) => l > 0.8).length / lids.length).toBeGreaterThan(0.85); // But his eyes are nearly always open.
    expect(leans.size).toBeGreaterThan(60);
  });

  // Breaks if someone who asked for less motion still gets waving, hopping or blinking.
  it("holds still when motion is turned down, but still changes pose", () => {
    const a = new Actor("hello", 9, true), seen = new Set<string>();
    run(a, 3, (r) => seen.add(numbers(r).map(([, v]) => v.toFixed(3)).join()));
    expect(seen.size).toBe(1);
    a.go("unclear");
    expect(run(a, 1.5).tilt).toBeCloseTo(POSES.unclear.tilt!, 0);
  });

  it("looks at what it is told to, unless the pose is looking somewhere itself", () => {
    const at = (pose: PoseName, x: number) => { const a = new Actor(pose, 4); a.look(x, 0); return run(a, 1).lookX; };
    expect(at("listen", 1) - at("listen", -1)).toBeGreaterThan(1);
    expect(at("think", 1) - at("think", -1)).toBeLessThan(0.2);
  });

  it("does the same thing for the same seed", () => expect(still("ask", 2, 3)).toEqual(still("ask", 2, 3)));

  it("bends his curl into a question mark and an exclamation mark", () => {
    const hook = curl({ hook: 1, spike: 0 }), spike = curl({ hook: 0, spike: 1 }), rest = curl({ hook: 0, spike: 0 });
    expect([rest.dot, hook.dot > 5, spike.dot > 5]).toEqual([0, true, true]);
    expect(new Set(spike.points.map(([x]) => x)).size).toBe(1); // Straight up.
    expect(Math.max(...hook.points.map(([x]) => x))).toBeGreaterThan(15); // Out to the right, and back over to the left.
    expect(hook.points.at(-1)![0]).toBeLessThan(-8);
  });
});

describe("how he is built", () => {
  it("never puts a hand inside his jumper", () => {
    for (const p of names) {
      const r = still(p, 1.4);
      for (const s of ["a", "b"] as const) { const { to } = arm(r, s); if (to.y < 200) expect(to.z, `${p} ${s}`).toBeGreaterThanOrEqual(chestZ(to.x, to.y) + 13); }
    }
  });
  it("draws both halves of an outline the same", () => {
    expect(sample(SKULL).at(-1)).toEqual([0, 358]);
    expect(mirrored(TORSO, (y) => y).match(/C/g)).toHaveLength(TORSO.curves.length * 2);
    expect(faceZ(39, 266)).toBeCloseTo(faceZ(-39, 266));
    expect(faceZ(0, 500)).toBe(0);
  });
});

describe("his face", () => {
  it("shuts his eyes downwards when he blinks and upwards when he's happy", () => {
    const open = eyeShape(1, 0), blink = eyeShape(0, 0), happy = eyeShape(1, 1);
    expect(open.top + open.bottom).toBeGreaterThan(55);
    expect(blink.top).toBeLessThan(0);
    expect(happy.top).toBeGreaterThan(8);
    expect(happy.top + happy.bottom).toBeLessThan(3);
  });
  it("has a line for a closed mouth and a hole for an open one", () => {
    expect(mouthShape({ open: 0, wide: 0, smile: 0.6, wobble: 0 }).hole).toBeNull();
    const laugh = mouthShape({ open: 1, wide: 0.7, smile: 1, wobble: 0 });
    expect(laugh.hole).toMatch(/Z$/);
    expect(laugh.teeth).not.toBe("");
  });
});
