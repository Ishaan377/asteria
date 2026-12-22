import type { Rig } from "./actor";

/**
 * His eyes and mouth as path text, so the flat drawing and the face painted on the 3D model are the same face.
 * Units are his own, y runs down, and each shape is centred on its own middle.
 */
export const EYE = { rx: 29, ry: 29, apart: 39, y: 266 };
export const MOUTH_Y = 215;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const n = (v: number) => v.toFixed(2);

/** The part of an eye that shows between the lids, and the line of the upper lid. Shut, that line is the whole eye. */
export function eyeShape(lid: number, joy: number): { open: string; lash: string; top: number; bottom: number } {
  const { rx, ry } = EYE, j = Math.min(1, Math.max(0, joy));
  const bottom = mix(ry + 1, -11, j), top = Math.max(-bottom, mix(mix(-9, ry + 1, Math.min(1, Math.max(0, lid))), 12, j * j));
  const a = (4 / 3) * top, b = (4 / 3) * bottom;
  const lash = `M${-rx} 0C${-rx} ${n(-a)} ${rx} ${n(-a)} ${rx} 0`;
  return { lash, open: `${lash}C${rx} ${n(b)} ${-rx} ${n(b)} ${-rx} 0Z`, top, bottom };
}

export type Mouth = { /** The line of the lips, drawn always. */ line: string; /** The hole, when his mouth is open. */ hole: string | null; teeth: string; tongue: { x: number; y: number; rx: number; ry: number } };
export function mouthShape(r: Pick<Rig, "open" | "wide" | "smile" | "wobble">): Mouth {
  const open = Math.min(1, Math.max(0, r.open)), smile = Math.max(-1, Math.min(1.2, r.smile)), a = Math.max(8, 16 + 13 * r.wide), corner = -5 * smile, sag = 6.5 * smile;
  if (open < 0.05) {
    const pts = Array.from({ length: 25 }, (_, i) => {
      const u = -1 + i / 12;
      return `${n(u * a)} ${n(corner + (sag - corner) * (1 - u * u) + r.wobble * 3.4 * Math.sin((u + 1) * Math.PI * 1.55 + 0.5) * (1 - Math.abs(u) ** 6))}`;
    });
    return { line: `M${pts.join("L")}`, hole: null, teeth: "", tongue: { x: 0, y: 0, rx: 0, ry: 0 } };
  }
  // A wide smile has a flat top lip; a gasp is round.
  const deep = 25 * open, lift = 11 * open * Math.max(0, 1 - Math.max(0, smile) * 1.15), top = corner + (sag - corner) * 0.62 - lift;
  const hole = `M${n(-a)} ${n(corner)}Q0 ${n(2 * top - corner)} ${n(a)} ${n(corner)}C${n(a * 1.06)} ${n(corner + deep * 1.3)} ${n(-a * 1.06)} ${n(corner + deep * 1.3)} ${n(-a)} ${n(corner)}Z`;
  // Two front teeth, a little too big for him.
  const t = Math.min(9, deep * 0.5), w = Math.min(7.5, a * 0.36);
  return {
    line: hole, hole,
    teeth: smile > 0.35 ? `M${n(-w * 2)} ${n(top - 5)}v${n(t + 2)}q0 3.4 3.4 3.4h${n(w * 4 - 6.8)}q3.4 0 3.4 -3.4v${n(-(t + 2))}z` : "",
    tongue: { x: 0, y: corner + deep * 1.02, rx: a * 0.62, ry: deep * 0.36 },
  };
}

/** Paints an eye, lids and all, filling a square picture `size` across. The lids are skin, so a blink closes the whole lens. */
export function paintEye(c: CanvasRenderingContext2D, size: number, lid: number, joy: number, r: Pick<Rig, "lookX" | "lookY" | "pupil">, ink: string, skin: string) {
  const e = eyeShape(lid, joy), k = size / (2 * (EYE.rx + 2)), open = new Path2D(e.open), shut = Math.min(1, Math.max(0, 1 - (e.top + e.bottom - 2) / 7));
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.fillStyle = skin;
  c.fillRect(0, 0, size, size);
  c.setTransform(k, 0, 0, k, size / 2, size / 2);
  c.save();
  c.fillStyle = "#fff";
  c.fill(open);
  c.clip(open);
  c.translate(r.lookX * 11.5, -r.lookY * 11);
  c.scale(r.pupil, r.pupil);
  c.fillStyle = ink;
  c.beginPath();
  c.ellipse(0, 0, 13.5, 15.5, 0, 0, 7);
  c.fill();
  c.fillStyle = "#fff";
  c.beginPath();
  c.arc(4.5, -5.5, 4.8, 0, 7);
  c.fill();
  c.restore();
  if (!shut) return;
  c.globalAlpha = shut;
  c.strokeStyle = ink;
  c.lineWidth = 7;
  c.lineCap = "round";
  c.stroke(new Path2D(e.lash));
  c.globalAlpha = 1;
}

/** Paints his mouth on a clear picture, `scale` pixels to a unit. */
export function paintMouth(c: CanvasRenderingContext2D, w: number, h: number, scale: number, r: Rig, ink: { line: string; hole: string; tongue: string }) {
  const m = mouthShape(r);
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, w, h);
  c.setTransform(scale, 0, 0, scale, w / 2, h / 2);
  if (!m.hole) {
    c.strokeStyle = ink.line;
    c.lineWidth = 6;
    c.lineCap = c.lineJoin = "round";
    c.stroke(new Path2D(m.line));
    return;
  }
  const hole = new Path2D(m.hole);
  c.save();
  c.fillStyle = ink.hole;
  c.fill(hole);
  c.clip(hole);
  c.fillStyle = ink.tongue;
  c.beginPath();
  c.ellipse(m.tongue.x, m.tongue.y, m.tongue.rx, m.tongue.ry, 0, 0, 7);
  c.fill();
  c.fillStyle = "#fff";
  if (m.teeth) c.fill(new Path2D(m.teeth));
  c.restore();
}
