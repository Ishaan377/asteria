/**
 * Where every star sits. Pure and repeatable: the same map always gives the same sky, so the preview, the full map
 * and the flight between concepts all share one set of positions. Foundations start at the left of a wide sky and
 * at the bottom of a tall one. Distances are screen pixels at 1:1 zoom.
 */
import type { Graph } from "./types";
import { depths } from "./dag";
import { spreadLevel } from "./layout";

export type Shape = "band" | "wide" | "square" | "tall";
export type Point = { x: number; y: number; z: number };
export type Constellation = { shape: Shape; points: Record<string, Point>; width: number; height: number };

/** Room kept around a star for its name underneath. */
export const CELL = { w: 118, h: 64 };
const ASPECT: Record<Shape, number> = { band: 2.75, wide: 2.05, square: 1.3, tall: 0.62 };

export function shapeFor(width: number, height: number): Shape {
  const a = width / Math.max(1, height);
  return a >= 2.2 ? "band" : a >= 1.6 ? "wide" : a >= 0.95 ? "square" : "tall";
}

/** A steady number in 0..1 from a concept's id. */
export function seeded(id: string, salt = 0): number {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

const made = new Map<string, Constellation>();

export function constellation(graph: Graph, shape: Shape): Constellation {
  if (!graph.nodes.length) return { shape, points: {}, width: 0, height: 0 };
  // Worked out once per map: the preview, the full map and the flight then open on it at once.
  const key = [shape, ...graph.nodes.map((n) => n.id), ...graph.links.map((l) => `${l.source}>${l.target}`)].join("|");
  let sky = made.get(key);
  if (!sky) {
    sky = arrange(graph, shape);
    if (made.size > 24) made.clear();
    made.set(key, sky);
  }
  return sky;
}

function arrange(graph: Graph, shape: Shape): Constellation {
  const across = shape === "wide" || shape === "band";
  const depth = depths(graph);
  const linked = new Set(graph.links.flatMap((l) => [l.source, l.target]));
  const rows = order(graph, depth);

  // Along = the way the levels run. Side = across a level. A star needs more room sideways (its name) than upwards.
  const alongGap = across ? CELL.w : CELL.h;
  const sideGap = across ? CELL.h : CELL.w;
  // A narrow sky can't hold a long level in one row, so it breaks into staggered rows of at most this many.
  const most = shape === "tall" ? 3 : shape === "square" ? 6 : shape === "band" ? 5 : 7;

  const along: Record<string, number> = {};
  const side: Record<string, number> = {};
  let cursor = 0;
  for (const row of rows) {
    const parts = Math.ceil(row.length / most);
    row.forEach((id, i) => {
      along[id] = cursor + (i % parts) * alongGap * 0.92;
      side[id] = (i - (row.length - 1) / 2) * (sideGap / parts);
    });
    cursor += alongGap * (0.92 * (parts - 1) + 1);
  }

  settleSides(graph, rows, side, sideGap);
  // A gentle wander, so a run of single concepts reads as a constellation and not as a ruler line.
  const phase = seeded(graph.nodes[0].id) * 6.28;
  rows.forEach((row, level) => {
    const sway = Math.sin(level * 1.15 + phase) * sideGap * (row.length < 3 ? 0.95 : 0.3);
    for (const id of row) {
      side[id] += sway + (seeded(id, 1) - 0.5) * sideGap * 0.34;
      along[id] += (seeded(id, 2) - 0.5) * alongGap * 0.3;
    }
  });

  const points: Record<string, Point> = {};
  for (const { id } of graph.nodes) {
    points[id] = {
      x: across ? along[id] : side[id],
      y: across ? side[id] : along[id],
      z: (seeded(id, 3) - 0.5) * (linked.has(id) ? 56 : 100),
    };
  }
  stretch(points, ASPECT[shape]);
  separate(points);
  centre(points, shape);
  tidy(graph, points, across);
  separate(points);
  return centre(points, shape);
}

/** Concepts by level, ordered so that links cross as little as possible. Unlinked ones wait at the ends. */
function order(graph: Graph, depth: Record<string, number>): string[][] {
  const levels = Math.max(0, ...graph.nodes.map((n) => depth[n.id] ?? 0));
  let rows = Array.from({ length: levels + 1 }, (_, i) => graph.nodes.filter((n) => (depth[n.id] ?? 0) === i).map((n) => n.id));
  const near = new Map<string, string[]>(graph.nodes.map((n) => [n.id, []]));
  for (const l of graph.links) {
    near.get(l.source)?.push(l.target);
    near.get(l.target)?.push(l.source);
  }
  const place = (rs: string[][]) => new Map(rs.flatMap((r) => r.map((id, i) => [id, r.length < 2 ? 0.5 : i / (r.length - 1)] as const)));
  let best = rows, fewest = crossings(graph, rows, depth);
  for (let sweep = 0; sweep < 14 && fewest > 0; sweep++) {
    const at = place(rows);
    const next = [...rows];
    for (let k = 0; k < rows.length; k++) {
      const i = sweep % 2 ? rows.length - 1 - k : k;
      const pull = (id: string) => {
        const ns = near.get(id)!.filter((n) => (sweep % 4 < 2 ? (depth[n] ?? 0) < i : true));
        const use = ns.length ? ns : near.get(id)!;
        return use.length ? use.reduce((s, n) => s + (at.get(n) ?? 0.5), 0) / use.length : 2;
      };
      next[i] = [...next[i]].map((id) => [id, pull(id)] as const).sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0])).map((x) => x[0]);
      next[i].forEach((id, j) => at.set(id, next[i].length < 2 ? 0.5 : j / (next[i].length - 1)));
    }
    rows = next;
    const c = crossings(graph, rows, depth);
    if (c < fewest) [best, fewest] = [rows, c];
  }
  return best;
}

function crossings(graph: Graph, rows: string[][], depth: Record<string, number>): number {
  const x = new Map(rows.flatMap((r) => r.map((id, i) => [id, r.length < 2 ? 0.5 : i / (r.length - 1)] as const)));
  const seg = graph.links.map((l) => ({ a: [depth[l.source] ?? 0, x.get(l.source) ?? 0], b: [depth[l.target] ?? 0, x.get(l.target) ?? 0] }));
  let n = 0;
  for (let i = 0; i < seg.length; i++) for (let j = i + 1; j < seg.length; j++) if (cross(seg[i].a, seg[i].b, seg[j].a, seg[j].b)) n++;
  return n;
}

function cross(a: number[], b: number[], c: number[], d: number[]): boolean {
  const side = (p: number[], q: number[], r: number[]) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
  return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
}

/** Slide each concept towards the ones it is linked to, keeping its place in the row and room for its name. */
function settleSides(graph: Graph, rows: string[][], side: Record<string, number>, gap: number) {
  for (let pass = 0; pass < 10; pass++) {
    for (const row of pass % 2 ? [...rows].reverse() : rows) {
      const want = row.map((id) => {
        const ns = graph.links.flatMap((l) => (l.source === id ? [side[l.target]] : l.target === id ? [side[l.source]] : []));
        return ns.length ? side[id] * 0.4 + (ns.reduce((s, v) => s + v, 0) / ns.length) * 0.6 : side[id];
      });
      // Keep the crossing-free order: a concept may close up on its neighbour but never jump over it.
      for (let i = 1; i < want.length; i++) want[i] = Math.max(want[i], want[i - 1] + 0.01);
      spreadLevel(want, row.length > 3 ? gap * 0.8 : gap).forEach((v, i) => (side[row[i]] = v));
    }
  }
}

/** Open the narrow direction out towards the frame's own proportions, so the map fills it. */
function stretch(points: Record<string, Point>, aspect: number) {
  const b = bounds(points);
  const w = b.w + CELL.w, h = b.h + CELL.h;
  const [sx, sy] = w / h < aspect ? [Math.min(1.9, (aspect * h) / w), 1] : [1, Math.min(2.2, w / aspect / h)];
  for (const p of Object.values(points)) {
    p.x *= sx;
    p.y *= sy;
  }
}

/** Push apart any two stars whose names would still touch. */
function separate(points: Record<string, Point>) {
  const ids = Object.keys(points).sort();
  for (let pass = 0; pass < 160; pass++) {
    let moved = false;
    for (let i = 0; i < ids.length; i++)
      for (let j = i + 1; j < ids.length; j++) {
        const a = points[ids[i]], b = points[ids[j]];
        const ox = CELL.w - Math.abs(a.x - b.x), oy = CELL.h - Math.abs(a.y - b.y);
        if (ox <= 0.01 || oy <= 0.01) continue;
        moved = true;
        if (ox / CELL.w < oy / CELL.h) {
          const d = (ox / 2 + 0.5) * (a.x < b.x || (a.x === b.x && i < j) ? -1 : 1);
          a.x += d;
          b.x -= d;
        } else {
          const d = (oy / 2 + 0.5) * (a.y < b.y || (a.y === b.y && i < j) ? -1 : 1);
          a.y += d;
          b.y -= d;
        }
      }
    if (!moved) return;
  }
}

/** How far a star must stay from a link that isn't its own, so a line passing by never reads as a connection. */
export const CLEAR = 26;

/**
 * Small sideways moves, one star at a time, each kept only if the sky gets easier to read: fewer links running
 * through other stars or under their names, fewer crossings, and never two names in one place.
 */
function tidy(graph: Graph, points: Record<string, Point>, across: boolean) {
  const ids = graph.nodes.map((n) => n.id);
  const links = graph.links.filter((l) => points[l.source] && points[l.target]);
  const own = new Map(ids.map((id) => [id, links.filter((l) => l.source === id || l.target === id)]));
  const under = (p: Point, a: Point, b: Point) => {
    const off = distance(p, a, b);
    // The name sits just below its star, so a line through there is a nuisance as well.
    return (off < CLEAR ? (CLEAR - off) * 5 + (off < 14 ? 60 : 0) : 0) + (distance({ ...p, y: p.y - 20 }, a, b) < 9 ? 14 : 0);
  };
  const cost = (id: string) => {
    const p = points[id];
    let c = 0;
    for (const other of ids) {
      if (other === id) continue;
      const q = points[other], ox = CELL.w - Math.abs(p.x - q.x), oy = CELL.h - Math.abs(p.y - q.y);
      if (ox > 0 && oy > 0) c += 200 + Math.min(ox, oy) * 4;
    }
    for (const l of links) if (l.source !== id && l.target !== id) c += under(p, points[l.source], points[l.target]);
    for (const l of own.get(id)!) {
      const a = points[l.source], b = points[l.target];
      for (const other of ids) if (other !== l.source && other !== l.target) c += under(points[other], a, b);
      for (const m of links) {
        if (m === l || [m.source, m.target].some((x) => x === l.source || x === l.target)) continue;
        if (cross([a.x, a.y], [b.x, b.y], [points[m.source].x, points[m.source].y], [points[m.target].x, points[m.target].y])) c += 45;
      }
      c += Math.hypot(a.x - b.x, a.y - b.y) * 0.04;
    }
    return c;
  };
  const axis = across ? "y" : "x", steps = across ? [16, 32, 48, 72, 100, 130] : [20, 40, 64, 96, 130];
  const reach = Math.max(...ids.map((id) => Math.abs(points[id][axis]))) * 1.12;
  for (let pass = 0; pass < 12; pass++) {
    let moved = false;
    for (const id of pass % 2 ? [...ids].reverse() : ids) {
      const p = points[id], was = p[axis];
      let best = cost(id) - 6, at = was;
      for (const step of steps.flatMap((v) => [v, -v])) {
        p[axis] = was + step;
        if (Math.abs(p[axis]) > reach) continue; // stay inside the outline it already has
        const c = cost(id) + Math.abs(step) * 0.08;
        if (c < best) [best, at] = [c, p[axis]];
      }
      p[axis] = at;
      if (at !== was) moved = true;
    }
    // Two concepts at the same stage may simply trade places.
    const run = across ? "x" : "y", near = (across ? CELL.w : CELL.h) * 0.7;
    for (let i = 0; i < ids.length; i++)
      for (let j = i + 1; j < ids.length; j++) {
        const a = points[ids[i]], b = points[ids[j]];
        if (Math.abs(a[run] - b[run]) > near) continue;
        const before = cost(ids[i]) + cost(ids[j]);
        [a[axis], b[axis]] = [b[axis], a[axis]];
        if (cost(ids[i]) + cost(ids[j]) < before - 8) moved = true;
        else [a[axis], b[axis]] = [b[axis], a[axis]];
      }
    if (!moved) return;
  }
}

/** How far a point is from the middle stretch of a link. */
export function distance(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x, dy = b.y - a.y, len = dx * dx + dy * dy || 1;
  const t = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len));
  return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t);
}

function bounds(points: Record<string, Point>) {
  const xs = Object.values(points).map((p) => p.x), ys = Object.values(points).map((p) => p.y);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 };
}

function centre(points: Record<string, Point>, shape: Shape): Constellation {
  const b = bounds(points);
  for (const p of Object.values(points)) {
    p.x -= b.cx;
    p.y -= b.cy;
  }
  return { shape, points, width: b.w, height: b.h };
}
