import { CatmullRomCurve3, Vector3 } from "three";
import type { Point } from "@/lib/graph/constellation";

/** Camera maths, kept apart from the renderer so it can be tested. A view looks at a point from a distance and an angle. */
export type View = { x: number; y: number; z: number; yaw: number; pitch: number; dist: number };
export type Frame = { width: number; height: number };
/** Room to keep clear. `right` is a strip covered by a panel: the map frames itself in what is left. */
export type Pad = { x: number; top: number; bottom: number; right?: number };

export const FOV = 40;
/** Pixels per scene unit at distance 1. */
export const focal = (height: number, fov = FOV) => height / 2 / Math.tan((fov * Math.PI) / 360);
export const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
export const easeOut = (t: number) => 1 - (1 - t) ** 3;
/** For the camera: answers at once, then takes its time to settle. The curve cubic-bezier(.3, 0, .08, 1). */
export function settle(t: number): number {
  if (t <= 0 || t >= 1) return Math.min(1, Math.max(0, t));
  const x = (u: number) => 3 * (1 - u) ** 2 * u * 0.3 + 3 * (1 - u) * u * u * 0.08 + u ** 3;
  let lo = 0, hi = 1;
  for (let i = 0; i < 22; i++) {
    const m = (lo + hi) / 2;
    if (x(m) < t) lo = m;
    else hi = m;
  }
  const u = (lo + hi) / 2;
  return 3 * (1 - u) * u * u + u ** 3;
}
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Which way a view faces: towards the viewer, right and up, as unit vectors. */
function axes(v: View) {
  const cp = Math.cos(v.pitch), out = { x: Math.sin(v.yaw) * cp, y: Math.sin(v.pitch), z: Math.cos(v.yaw) * cp }, right = { x: Math.cos(v.yaw), y: 0, z: -Math.sin(v.yaw) };
  return { out, right, up: { x: out.y * right.z, y: out.z * right.x - out.x * right.z, z: -out.y * right.x } };
}
/** Where a point is drawn from a view, in pixels, and how many pixels one unit is there. */
export function see(v: View, p: Point, f: Frame): { x: number; y: number; k: number } {
  const { out, right, up } = axes(v), d = { x: p.x - v.x, y: p.y - v.y, z: p.z - v.z };
  const dot = (a: Point) => a.x * d.x + a.y * d.y + a.z * d.z, k = focal(f.height) / Math.max(1, v.dist - dot(out));
  return { x: f.width / 2 + dot(right) * k, y: f.height / 2 - dot(up) * k, k };
}
/** The point a view draws at a pixel, on the plane it is focused on. The other way round from `see`. */
export function at(v: View, x: number, y: number, f: Frame): Point {
  const { right, up } = axes(v), k = focal(f.height) / v.dist, a = (x - f.width / 2) / k, b = (f.height / 2 - y) / k;
  return { x: v.x + right.x * a + up.x * b, y: v.y + right.y * a + up.y * b, z: v.z + right.z * a + up.z * b };
}

/** The whole constellation, front on, as large as fits with room kept for names and anything covering the frame. */
export function fitView(points: Point[], frame: Frame, pad: Pad, maxScale = 1.7): View {
  const f = focal(frame.height);
  if (!points.length) return { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, dist: f };
  const xs = points.map((p) => p.x), ys = points.map((p) => p.y);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const halfW = Math.max(20, (frame.width - (pad.right ?? 0)) / 2 - pad.x);
  const halfH = Math.max(20, (frame.height - pad.top - pad.bottom) / 2);
  let dist = f / maxScale;
  for (const p of points) dist = Math.max(dist, (Math.abs(p.x - cx) * f) / halfW + p.z, (Math.abs(p.y - cy) * f) / halfH + p.z);
  // Aim off centre so the map sits in the middle of the part of the frame that isn't covered.
  return { x: cx + ((pad.right ?? 0) / 2) * (dist / f), y: cy + ((pad.top - pad.bottom) / 2) * (dist / f), z: 0, yaw: 0, pitch: 0, dist };
}

/** How open the orbits look: flatter in a wide frame, rounder in a tall one. */
export const orbitTilt = (frame: Frame) => Math.min(0.8, Math.max(0.56, (frame.height / frame.width) * 0.72));

export function systemView(star: Point, radius: number, frame: Frame, pad: Pad): View {
  const f = focal(frame.height);
  const halfW = Math.max(40, (frame.width - (pad.right ?? 0)) / 2 - pad.x), halfH = Math.max(40, (frame.height - pad.top - pad.bottom) / 2);
  const scale = Math.min(halfW / (radius + 2), halfH / (radius * orbitTilt(frame) + 3), Math.min(13, frame.height / 50));
  const dist = f / scale;
  return { x: star.x + (pad.right ?? 0) / 2 / scale, y: star.y + ((pad.top - pad.bottom) / 2) / scale, z: star.z, yaw: 0, pitch: 0, dist };
}

export type Move = { /** The view part-way there; `t` is already eased. */ at(t: number): View; /** How long the move feels. A tenfold zoom is about 1.6. */ length: number };

/**
 * The way from one view to another.
 *
 * Going in or out, the camera zooms about the one point both views agree on. So a star grows from exactly where it
 * was clicked and slides to its place as it nears, never swinging off the side first. Between two places too far
 * apart for that, it lifts, crosses and comes down along the smoothest path there is (van Wijk and Nuij, 2003).
 */
export function move(a: View, b: View): Move {
  const dx = b.x - a.x, dy = b.y - a.y, gap = Math.hypot(dx, dy), zoom = Math.log(b.dist / a.dist);
  const along = (slide: number, dist: number, t: number): View => ({ x: mix(a.x, b.x, slide), y: mix(a.y, b.y, slide), z: mix(a.z, b.z, slide), yaw: mix(a.yaw, b.yaw, t), pitch: mix(a.pitch, b.pitch, t), dist });
  const ends = (f: (t: number) => View) => (t: number) => (t <= 0 ? a : t >= 1 ? b : f(t));
  const near = Math.min(a.dist, b.dist), far = Math.max(a.dist, b.dist), turn = Math.hypot(b.yaw - a.yaw, b.pitch - a.pitch);
  if (gap < near * 0.02 || (Math.abs(zoom) > 0.4 && gap < far * 1.2)) {
    return {
      length: Math.max(Math.abs(zoom) / Math.SQRT2, turn, gap / far),
      at: ends((t) => {
        const dist = a.dist * Math.exp(zoom * t);
        return along(Math.abs(zoom) < 1e-3 ? t : (a.dist - dist) / (a.dist - b.dist), dist, t);
      }),
    };
  }
  const foot = (w: number, side: number) => (b.dist ** 2 - a.dist ** 2 + side * 4 * gap * gap) / (4 * w * gap);
  const r0 = Math.log(Math.sqrt(foot(a.dist, 1) ** 2 + 1) - foot(a.dist, 1)), r1 = Math.log(Math.sqrt(foot(b.dist, -1) ** 2 + 1) - foot(b.dist, -1));
  return {
    length: Math.max((r1 - r0) / Math.SQRT2, turn),
    at: ends((t) => {
      const r = mix(r0, r1, t);
      return along((a.dist / (2 * gap)) * (Math.cosh(r0) * Math.tanh(r) - Math.sinh(r0)), (a.dist * Math.cosh(r0)) / Math.cosh(r), t);
    }),
  };
}

/** Past the edge of what can be reached, a drag still follows the finger, but less and less. */
export function stretch(raw: number, limit: number, give: number): number {
  const over = raw - limit;
  return limit + Math.sign(over) * give * (1 - 1 / ((Math.abs(over) * 0.55) / give + 1));
}

/** Pan and zoom stay near the map: it can never be lost off the side of the frame. */
export function clampView(v: View, bounds: { w: number; h: number }, home: View): View {
  const dist = Math.min(Math.max(v.dist, 90), home.dist * 1.25);
  const loose = 40;
  return {
    ...v,
    dist,
    x: Math.min(Math.max(v.x, -bounds.w / 2 - loose), bounds.w / 2 + loose),
    y: Math.min(Math.max(v.y, -bounds.h / 2 - loose + Math.min(0, home.y)), bounds.h / 2 + loose + Math.max(0, home.y)),
    yaw: Math.min(1.1, Math.max(-1.1, v.yaw)),
    pitch: Math.min(0.9, Math.max(-0.9, v.pitch)),
  };
}

export type Pose = { pos: Vector3; look: Vector3; fov: number; /** 0 at rest, 1 at full speed */ speed: number; /** how far along the route */ s: number };

/** The asteria flight: start face to face with the star, drop in behind the light on the route, ease into the destination. */
export function flightPath(stops: Point[]) {
  const pts = stops.map((p) => new Vector3(p.x, p.y, p.z));
  // One stop (a move between activities on the same concept) has no route: the camera only leans in.
  const curve = pts.length > 1 ? new CatmullRomCurve3(pts, false, "centripetal") : null;
  const length = curve?.getLength() ?? 0;
  return (u: number, near: number): Pose => {
    const t = Math.min(1, Math.max(0, u));
    if (!curve) return { pos: pts[0].clone().setZ(pts[0].z + near * (1.18 - 0.18 * easeOut(t))), look: pts[0].clone(), fov: FOV, speed: 0, s: 1 };
    const s = easeInOut(smooth(0.06, 0.96, t) * 0.55 + Math.min(1, Math.max(0, (t - 0.06) / 0.9)) * 0.45);
    const at = curve.getPointAt(s), dir = curve.getTangentAt(Math.min(0.999, Math.max(0.001, s)));
    const chase = smooth(0.04, 0.34, t) * (1 - smooth(0.6, 0.97, t));
    const back = Math.min(74, 30 + length * 0.22);
    const front = at.clone().add(new Vector3(0, 0, mix(near * 1.12, near, t)));
    const behind = at.clone().addScaledVector(dir, -back).add(new Vector3(0, 0, 54));
    const ahead = at.clone().addScaledVector(dir, Math.min(44, length * 0.3));
    return { pos: front.lerp(behind, chase), look: at.clone().lerp(ahead, chase), fov: FOV + 20 * chase, speed: chase, s };
  };
}
