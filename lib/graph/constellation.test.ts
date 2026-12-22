import { describe, expect, it } from "vitest";
import { demoGraph } from "@/lib/demo/calculus";
import { denseGraph } from "@/lib/dev/dense";
import { CELL, constellation, distance, shapeFor, type Shape } from "./constellation";
import { depths } from "./dag";
import { chain, node } from "./fixtures";
import { starSystem } from "./system";
import type { Graph } from "./types";

const SHAPES: Shape[] = ["band", "wide", "square", "tall"];
const maps: [string, Graph][] = [["calculus", demoGraph], ["dense", denseGraph], ["a long chain", chain(14)], ["one concept", { nodes: [node("a")], links: [] }]];

describe("constellation", () => {
  for (const [label, g] of maps)
    for (const shape of SHAPES) {
      // Breaks if two names can sit on top of each other, or a concept is left without a place.
      it(`${label}, ${shape}: every star has a finite place with room for its name`, () => {
        const { points } = constellation(g, shape);
        const all = g.nodes.map((n) => points[n.id]);
        for (const p of all) expect([p.x, p.y, p.z].every(Number.isFinite)).toBe(true);
        for (let i = 0; i < all.length; i++)
          for (let j = i + 1; j < all.length; j++) {
            const clear = Math.abs(all[i].x - all[j].x) >= CELL.w - 1 || Math.abs(all[i].y - all[j].y) >= CELL.h - 1;
            expect(clear, `${g.nodes[i].id} and ${g.nodes[j].id}`).toBe(true);
          }
      });
    }

  // Breaks if a star moves between visits, or between the preview and the flight.
  it("gives the same sky every time", () => {
    for (const s of SHAPES) {
      const first = structuredClone(constellation(denseGraph, s));
      for (let i = 0; i < 30; i++) constellation({ nodes: [node(`other${i}`)], links: [] }, s); // push it out of the cache
      expect(constellation(structuredClone(denseGraph), s)).toEqual(first);
    }
  });

  it("runs from foundations to advanced: left to right when wide, bottom to top when tall", () => {
    const d = depths(demoGraph);
    for (const [shape, axis] of [["wide", "x"], ["tall", "y"]] as const) {
      const { points } = constellation(demoGraph, shape);
      for (const l of demoGraph.links) if (d[l.target] - d[l.source] >= 2) expect(points[l.target][axis], `${l.source} to ${l.target}`).toBeGreaterThan(points[l.source][axis]);
    }
  });

  // Breaks if a link runs through a concept it doesn't belong to, which reads as a prerequisite that isn't there.
  it("keeps links off other concepts' stars", () => {
    for (const [label, g, allowed] of [["calculus", demoGraph, 0], ["dense", denseGraph, 3]] as const)
      for (const shape of SHAPES) {
        const { points } = constellation(g, shape);
        const through = g.links.flatMap((l) => g.nodes.filter((n) => n.id !== l.source && n.id !== l.target && distance(points[n.id], points[l.source], points[l.target]) < 14).map((n) => `${l.source}→${l.target} through ${n.id}`));
        expect(through.length, `${label} ${shape}: ${through.join("; ")}`).toBeLessThanOrEqual(allowed);
      }
  });

  it("stays narrow enough for a phone when tall", () => {
    const { width, height } = constellation(denseGraph, "tall");
    expect(width / height).toBeLessThan(0.85);
  });
  it("copes with an empty map", () => {
    expect(constellation({ nodes: [], links: [] }, "wide").points).toEqual({});
  });
});

describe("shapeFor", () => {
  it("picks the sky that suits the frame", () => {
    expect(shapeFor(1100, 400)).toBe("band");
    expect(shapeFor(1100, 560)).toBe("wide");
    expect(shapeFor(800, 640)).toBe("square");
    expect(shapeFor(358, 520)).toBe("tall");
  });
});

describe("starSystem", () => {
  it("puts direct prerequisites inside and direct dependents outside, by their own ids", () => {
    const s = starSystem(demoGraph, "slope");
    expect(s.prerequisites).toEqual(["fractions", "graphs", "algebra"]);
    expect(s.dependents).toEqual(["rate-of-change"]);
    expect(s.orbits.map((o) => o.kind)).toEqual(["prerequisite", "dependent"]);
    expect(s.orbits[0].radius).toBeLessThan(s.orbits[1].radius);
  });
  it("is empty for a concept with no links", () => {
    expect(starSystem(denseGraph, "history")).toMatchObject({ prerequisites: [], dependents: [], orbits: [] });
  });
  // Breaks if a hub concept's planets are dropped or piled onto one orbit.
  it("spreads a crowded system over more orbits without losing a planet", () => {
    const hub: Graph = { nodes: [node("h"), ...Array.from({ length: 17 }, (_, i) => node(`d${i}`))], links: Array.from({ length: 17 }, (_, i) => ({ source: "h", target: `d${i}`, strength: 1 })) };
    const s = starSystem(hub, "h");
    expect(s.orbits).toHaveLength(3);
    expect(s.orbits.flatMap((o) => o.ids).sort()).toEqual(hub.nodes.slice(1).map((n) => n.id).sort());
    for (const o of s.orbits) expect(o.ids.length).toBeLessThanOrEqual(6);
  });
});
