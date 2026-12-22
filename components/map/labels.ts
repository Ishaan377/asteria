/** Where concept names go. Pure, so the no-overlap rule can be tested without a screen. */
export type Side = "below" | "above" | "right" | "left";
export type NameItem = { id: string; x: number; y: number; /** star radius on screen */ r: number; w: number; h: number; last?: Side | null; /** always shown: being pointed at, focused or asked about */ must?: boolean };
export type Placed = { side: Side; left: number; top: number };
type Box = [left: number, top: number, right: number, bottom: number];
/** A lit link on screen, from one star to the next. */
export type Beam = [x1: number, y1: number, x2: number, y2: number];

const SIDES: Side[] = ["below", "above", "right", "left"];
const hits = (a: Box, b: Box, pad: number) => a[0] - pad < b[2] && a[2] + pad > b[0] && a[1] - pad < b[3] && a[3] + pad > b[1];

/** Whether a beam passes through a box. */
function crosses([x1, y1, x2, y2]: Beam, [l, t, r, b]: Box): boolean {
  let from = 0, to = 1;
  for (const [d, near, far] of [[x2 - x1, l - x1, r - x1], [y2 - y1, t - y1, b - y1]]) {
    if (!d) {
      if (near > 0 || far < 0) return false;
      continue;
    }
    from = Math.max(from, Math.min(near / d, far / d));
    to = Math.min(to, Math.max(near / d, far / d));
  }
  return from < to;
}

/**
 * Places names in order of importance. Each tries under its star, then above, then beside it, and is left off
 * rather than drawn over another name or another star. A name keeps its side while that still fits, so names
 * don't hop about as the view moves. A spot clear of the lit route wins over one the route runs through.
 */
export function placeNames(items: NameItem[], frame: { width: number; height: number; bottom?: number; top?: number }, blocked: Box[] = [], beams: Beam[] = []): Map<string, Placed> {
  const out = new Map<string, Placed>();
  const taken: Box[] = [...blocked];
  const stars = items.map((i) => ({ id: i.id, box: [i.x - i.r - 2, i.y - i.r - 2, i.x + i.r + 2, i.y + i.r + 2] as Box }));
  const floor = frame.height - (frame.bottom ?? 0) - 4, roof = (frame.top ?? 0) + 4;
  for (const it of items) {
    if (it.x < -it.r || it.x > frame.width + it.r || it.y < -it.r || it.y > frame.height + it.r) continue;
    const sides = it.last ? [it.last, ...SIDES.filter((s) => s !== it.last)] : SIDES;
    let fallback: [Placed, Box] | null = null, struck: [Placed, Box] | null = null, found: [Placed, Box] | null = null;
    for (const side of sides) {
      const gap = it.r + 5;
      let left = side === "right" ? it.x + gap : side === "left" ? it.x - gap - it.w : it.x - it.w / 2;
      let top = side === "below" ? it.y + gap : side === "above" ? it.y - gap - it.h : it.y - it.h / 2;
      const [wantLeft, wantTop] = [left, top];
      left = Math.min(Math.max(left, 4), frame.width - it.w - 4);
      top = Math.min(Math.max(top, roof), floor - it.h);
      // Nudged in from an edge is fine; pushed off its own star is not.
      if (Math.abs(left - wantLeft) > (side === "right" || side === "left" ? 3 : it.w / 2) || Math.abs(top - wantTop) > 6) {
        if (!it.must) continue;
      }
      const box: Box = [left, top, left + it.w, top + it.h];
      const spot: Placed = { side, left, top };
      fallback ??= [spot, box];
      if (taken.some((t) => hits(box, t, side === it.last ? 3 : 7)) || stars.some((s) => s.id !== it.id && hits(box, s.box, 0))) continue;
      if (beams.some((b) => crosses(b, box))) {
        struck ??= [spot, box];
        continue;
      }
      found = [spot, box];
      break;
    }
    const best = found ?? struck ?? (it.must ? fallback : null);
    if (best) {
      out.set(it.id, best[0]);
      taken.push(best[1]);
    }
  }
  return out;
}

/** The star an arrow key moves to: the nearest one in that direction, preferring those straight ahead. */
export function nextStar(from: { x: number; y: number }, key: "ArrowUp" | "ArrowDown" | "ArrowLeft" | "ArrowRight", stars: { id: string; x: number; y: number }[]): string | null {
  const dir = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[key];
  let best: string | null = null, score = Infinity;
  for (const s of stars) {
    const dx = s.x - from.x, dy = s.y - from.y;
    const ahead = dx * dir[0] + dy * dir[1], off = Math.abs(dx * dir[1] - dy * dir[0]);
    if (ahead < 4 || off > ahead * 2.6) continue;
    const v = ahead + off * 1.7;
    if (v < score) [score, best] = [v, s.id];
  }
  return best;
}
