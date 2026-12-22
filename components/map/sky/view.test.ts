import { describe, expect, it } from "vitest";
import { constellation, shapeFor } from "@/lib/graph/constellation";
import { denseGraph } from "@/lib/dev/dense";
import { at, clampView, fitView, flightPath, focal, move, see, settle, stretch, systemView, type View } from "./view";

describe("fitView", () => {
  for (const frame of [{ width: 1280, height: 620 }, { width: 900, height: 700 }, { width: 358, height: 520 }]) {
    // Breaks if any concept can start outside the frame or under the covered strip.
    it(`shows every concept in a ${frame.width}×${frame.height} frame`, () => {
      const pad = { x: 40, top: 30, bottom: 110 };
      const points = Object.values(constellation(denseGraph, shapeFor(frame.width, frame.height)).points);
      const v = fitView(points, frame, pad);
      for (const p of points) {
        const s = see(v, p, frame);
        expect(s.x).toBeGreaterThanOrEqual(pad.x - 6);
        expect(s.x).toBeLessThanOrEqual(frame.width - pad.x + 6);
        expect(s.y).toBeGreaterThanOrEqual(pad.top - 6);
        expect(s.y).toBeLessThanOrEqual(frame.height - pad.bottom + 6);
      }
    });
  }
  it("doesn't blow a tiny map up to fill the screen", () => {
    const frame = { width: 1200, height: 600 };
    const v = fitView([{ x: 0, y: 0, z: 0 }], frame, { x: 20, top: 20, bottom: 20 });
    expect(focal(frame.height) / v.dist).toBeLessThanOrEqual(1.71);
  });
});

describe("see and at", () => {
  it("agree with each other, however the map is turned", () => {
    const f = { width: 1200, height: 600 }, v: View = { x: 40, y: -20, z: 6, yaw: 0.5, pitch: -0.3, dist: 420 };
    const p = at(v, 250, 480, f), s = see(v, p, f);
    expect([s.x, s.y].map(Math.round)).toEqual([250, 480]);
    expect(see(v, { x: 40, y: -20, z: 6 }, f)).toMatchObject({ x: 600, y: 300 });
  });
  it("draw what is nearer larger", () => {
    const f = { width: 800, height: 600 }, v: View = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, dist: 300 };
    expect(see(v, { x: 0, y: 0, z: 60 }, f).k).toBeGreaterThan(see(v, { x: 0, y: 0, z: 0 }, f).k);
  });
});

describe("move", () => {
  const wide: View = { x: 0, y: 0, z: 0, yaw: 0.3, pitch: 0, dist: 800 };
  const close: View = { x: 300, y: 120, z: 20, yaw: 0, pitch: 0, dist: 90 };
  it("starts and ends exactly on the two views", () => {
    for (const [a, b] of [[wide, close], [close, wide], [close, { ...close, x: -300 }]]) {
      expect(move(a, b).at(0)).toEqual(a);
      expect(move(a, b).at(1)).toEqual(b);
    }
  });
  // Breaks if opening a star throws it out of the frame before bringing it back: every star, in every shape of map.
  for (const frame of [{ width: 1248, height: 512 }, { width: 980, height: 576 }, { width: 358, height: 520 }]) {
    it(`grows each star from where it was clicked straight to its place, in a ${frame.width}×${frame.height} frame`, () => {
      const pad = { x: 60, top: 34, bottom: 46 }, panel = { ...pad, right: frame.width > 900 ? 350 : 0 };
      const points = Object.values(constellation(denseGraph, shapeFor(frame.width, frame.height)).points), home = fitView(points, frame, pad);
      for (const p of points) {
        const goal = systemView(p, 31, frame, panel), way = move(home, goal), end = see(goal, p, frame);
        let last = Infinity, size = 0;
        for (let t = 0; t <= 1.0001; t += 0.05) {
          const s = see(way.at(t), p, frame), off = Math.hypot(s.x - end.x, s.y - end.y);
          expect(off).toBeLessThanOrEqual(last + 1.5);
          expect(s.k).toBeGreaterThanOrEqual(size);
          [last, size] = [off, s.k];
        }
        expect(end.x).toBeCloseTo((frame.width - panel.right) / 2, 0);
      }
    });
  }
  it("lifts between two far-apart close views so the move can be followed, and feels longer the further it goes", () => {
    const near = move(close, { ...close, x: 200 }), far = move(close, { ...close, x: -300 });
    expect(far.at(0.5).dist).toBeGreaterThan(200);
    expect(far.length).toBeGreaterThan(near.length);
    let x = 301;
    for (let t = 0; t <= 1; t += 0.1) {
      expect(far.at(t).x).toBeLessThan(x + 0.01);
      x = far.at(t).x;
    }
  });
});

it("settle answers quickly and never overshoots", () => {
  expect([settle(0), settle(1)]).toEqual([0, 1]);
  expect(settle(0.3)).toBeGreaterThan(0.3);
  for (let t = 0.02; t < 1; t += 0.02) expect(settle(t)).toBeGreaterThan(settle(t - 0.02));
});

it("stretch gives way past the edge, but less and less, and never further than its limit", () => {
  expect(stretch(100, 100, 60)).toBe(100);
  expect(stretch(140, 100, 60)).toBeGreaterThan(110);
  expect(stretch(140, 100, 60)).toBeLessThan(140);
  expect(stretch(1e6, 100, 60)).toBeLessThan(160);
  expect(stretch(-140, -100, 60)).toBeLessThan(-110);
});

it("systemView keeps the outer orbit inside the frame", () => {
  for (const frame of [{ width: 1200, height: 620 }, { width: 358, height: 460 }]) {
    const v = systemView({ x: 10, y: 20, z: 5 }, 33.5, frame, { x: 40, top: 40, bottom: 40 });
    const k = focal(frame.height) / v.dist;
    expect(33.5 * k).toBeLessThanOrEqual(frame.width / 2 - 40);
  }
});

it("clampView never lets the map be dragged out of reach", () => {
  const home: View = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, dist: 700 };
  const v = clampView({ x: 9999, y: -9999, z: 0, yaw: 9, pitch: -9, dist: 1e6 }, { w: 800, h: 400 }, home);
  expect(v.x).toBeLessThanOrEqual(440);
  expect(v.y).toBeGreaterThanOrEqual(-240);
  expect(v.dist).toBeLessThanOrEqual(875);
});

describe("flightPath", () => {
  const stops = [{ x: 200, y: 100, z: 10 }, { x: 60, y: 20, z: -20 }, { x: -150, y: -60, z: 5 }];
  const pose = flightPath(stops);
  it("starts face to face with the current star and ends on the destination", () => {
    const a = pose(0, 120), b = pose(1, 120);
    expect(a.look.distanceTo({ x: 200, y: 100, z: 10 } as never)).toBeLessThan(0.01);
    expect(b.look.distanceTo({ x: -150, y: -60, z: 5 } as never)).toBeLessThan(0.01);
    expect(b.pos.z - 5).toBeCloseTo(120, 0);
    expect([a.speed, b.speed]).toEqual([0, 0]);
  });
  // Breaks if the flight skips the concepts in between.
  it("passes each concept on the real route, in order", () => {
    let nearest = Infinity, when = 0;
    for (let u = 0; u <= 1; u += 0.01) {
      const at = pose(u, 120);
      const d = Math.hypot(at.look.x - 60, at.look.y - 20);
      if (d < nearest) [nearest, when] = [d, u];
    }
    expect(nearest).toBeLessThan(30);
    expect(when).toBeGreaterThan(0.2);
    expect(when).toBeLessThan(0.85);
  });
  it("only leans in for a move on the same concept", () => {
    const still = flightPath([stops[0]]);
    expect(still(0.5, 100).speed).toBe(0);
    expect(still(1, 100).look.x).toBe(200);
  });
});
