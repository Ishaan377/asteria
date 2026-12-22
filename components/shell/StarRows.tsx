"use client";

import { useEffect, useRef } from "react";
import { reducedMotion, watchMotion } from "@/components/map/effects";
import { crossing, ease, GAP, outside, ringGlow, RINGS, ROW, shift, SLANT, type Box } from "./stars";

/** Both are lighter shades of the sidebar itself, never white. */
const REST = "rgba(96,106,205,.14)", LIT = "rgb(104,115,214)";
/** Half the width of a resting star and of a lit one. */
const SMALL = 5.1, BIG = 5.6;
/** Stars behind words keep this much of their light. */
const HUSH = 0.16;
/** Seconds between frames: plenty for a slow drift, and quicker while something is happening. */
const CALM = 1 / 30, LIVELY = 1 / 60;

/** The logo's star, tiny: four points, the lower one a little longer. */
function star(c: CanvasRenderingContext2D, r: number) {
  const k = 0.17 * r, low = r * 1.18;
  c.beginPath();
  c.moveTo(0, -r);
  c.quadraticCurveTo(k, -k, r * 0.92, 0);
  c.quadraticCurveTo(k, k, 0, low);
  c.quadraticCurveTo(-k, k, -r * 0.92, 0);
  c.quadraticCurveTo(-k, -k, 0, -r);
  c.fill();
}
const sheet = (w: number, h: number) => {
  const canvas = Object.assign(document.createElement("canvas"), { width: Math.max(1, w), height: Math.max(1, h) });
  return { canvas, c: canvas.getContext("2d")! };
};

/**
 * Rows of tiny stars drifting past each other behind the sidebar. The open tab is not a box: it is the stars under it,
 * lit up. They light in rings around the cursor too. The links stay ordinary links on top of all this.
 *
 * Resting stars are one repeating pattern for each direction, so only the few lit ones are ever drawn one by one.
 * `lit` finds the element whose place is lit (the sidebar's gliding highlight), `quiet` the words to keep clear of.
 */
export function StarRows({ lit = ".glide", quiet = "a, button" }: { lit?: string; quiet?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!, side = canvas.parentElement!, c = canvas.getContext("2d")!, cos = Math.cos(SLANT), sin = Math.sin(SLANT);
    let w = 0, h = 0, dpr = 1, rows = 0, count = 1, still = reducedMotion(), raf = 0, last = 0, clock = 0, seen = true, wordsAt = 0, livelyTill = 0, slidTill = 0, tabY = NaN;
    let resting: CanvasPattern[] = [], scale = 1, bright: HTMLCanvasElement | null = null, dim: HTMLCanvasElement | null = null, words: Box[] = [];
    const cursor = { x: -999, y: -999, on: false }, glow = new Map<number, number>();

    /** The pictures a frame is made of: a repeating strip for each set of rows, and one lit star. */
    const paint = () => {
      const across = Math.round(GAP * dpr * 2);
      scale = across / GAP;
      resting = [0, 1].map((odd) => {
        const tile = sheet(across, Math.round(2 * ROW * scale));
        tile.c.scale(scale, tile.canvas.height / (2 * ROW));
        tile.c.translate(GAP / 2, ROW * (0.5 + odd));
        tile.c.rotate(-SLANT); // The strip is laid at a slant, so its stars lean the other way to stand upright.
        tile.c.fillStyle = REST;
        star(tile.c, SMALL);
        return c.createPattern(tile.canvas, "repeat")!;
      });
      const one = sheet(Math.ceil(17 * dpr), Math.ceil(17 * dpr));
      one.c.translate(one.canvas.width / 2, one.canvas.height / 2);
      one.c.scale(dpr, dpr);
      one.c.fillStyle = LIT;
      star(one.c, BIG);
      bright = one.canvas;
    };
    const size = () => {
      const r = side.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1);
      if (r.width === w && r.height === h && d === dpr && bright) return;
      [w, h, dpr] = [r.width, r.height, d];
      if (w < 2) return;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      const reach = Math.hypot(w, h) + 40;
      rows = 2 * Math.ceil(reach / ROW / 2);
      count = Math.ceil(reach / GAP) + 2;
      glow.clear();
      paint();
      wordsAt = 0;
    };
    /** Where the icons and labels are. Measured now and then, since text sizes and languages change. */
    const listen = (o: DOMRect) => {
      words = [];
      const range = document.createRange();
      for (const el of side.querySelectorAll(quiet)) {
        const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        for (let n = walk.nextNode(); n; n = walk.nextNode()) {
          range.selectNodeContents(n);
          const b = range.getBoundingClientRect();
          if (b.width > 2 && b.height > 2) words.push({ x: b.x - o.x - 3, y: b.y - o.y + 1, w: b.width + 6, h: b.height - 2 });
        }
        for (const g of el.querySelectorAll("svg")) {
          const b = g.getBoundingClientRect();
          words.push({ x: b.x - o.x - 1, y: b.y - o.y - 1, w: b.width + 2, h: b.height + 2 });
        }
      }
      const cover = sheet(canvas.width, canvas.height);
      cover.c.scale(dpr, dpr);
      cover.c.filter = "blur(3px)";
      cover.c.fillStyle = "rgba(0,0,0,.6)";
      cover.c.beginPath();
      for (const b of words) cover.c.roundRect(b.x - 2, b.y - 2, b.w + 4, b.h + 4, 6);
      cover.c.fill();
      dim = cover.canvas;
    };
    /** Everything lit as a tab: the gliding highlight wherever its own transition has got to, and any open link outside it. */
    const tabs = (o: DOMRect): Box[] => {
      const nav = side.querySelector<HTMLElement>(lit), out: Box[] = [];
      if (nav?.hasAttribute("data-on")) {
        const n = nav.getBoundingClientRect(), y = n.y - o.y + new DOMMatrixReadOnly(getComputedStyle(nav, "::before").transform).m42;
        if (y !== tabY) [tabY, livelyTill, slidTill] = [y, last + 500, last + 160];
        out.push({ x: n.x - o.x, y, w: n.width, h: 44 });
      }
      for (const a of side.querySelectorAll<HTMLElement>("a[aria-current=page]")) {
        if (a.closest(lit)) continue;
        const b = a.getBoundingClientRect();
        out.push({ x: b.x - o.x, y: b.y - o.y, w: b.width, h: b.height });
      }
      return out;
    };
    const hush = (x: number, y: number) => words.reduce((m, b) => Math.min(m, HUSH + (1 - HUSH) * Math.min(1, Math.max(0, outside(x, y, b, 4) / 5))), 1);

    const frame = (now: number) => {
      raf = seen ? requestAnimationFrame(frame) : 0;
      const gone = last ? (now - last) / 1000 : 1;
      if (gone < (now < livelyTill ? LIVELY : CALM) - 0.004) return;
      const dt = Math.min(0.05, gone), o = side.getBoundingClientRect();
      last = now;
      if (!still) clock += dt;
      const open = tabs(o);
      if (now - wordsAt > 900 || !wordsAt) {
        listen(o);
        wordsAt = now;
      }

      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, canvas.width, canvas.height);
      resting.forEach((p, odd) => {
        p.setTransform(new DOMMatrix().translateSelf((w / 2) * dpr, (h / 2) * dpr).rotateSelf((SLANT * 180) / Math.PI).scaleSelf(dpr / scale)
          .translateSelf((shift(odd, clock) - GAP / 2) * scale, (-(rows / 2) - 0.5) * ROW * scale));
        c.fillStyle = p;
        c.fillRect(0, 0, canvas.width, canvas.height);
      });
      if (dim) {
        c.globalCompositeOperation = "destination-out";
        c.drawImage(dim, 0, 0);
        c.globalCompositeOperation = "source-over";
      }

      // How bright each star near a tab or the cursor should be. The rest have nothing to do.
      const goals = new Map<number, number>();
      const light = (area: Box, at: (x: number, y: number) => number) => {
        for (let r = 0; r < rows; r++) {
          const off = (r - rows / 2) * ROW, mx = w / 2 - off * sin - area.x, my = h / 2 + off * cos - area.y, from = shift(r, clock);
          const part = crossing(mx, my, area.w, area.h);
          if (!part) continue;
          for (let n = Math.ceil((part[0] - from) / GAP), end = (part[1] - from) / GAP; n <= end; n++) {
            const a = n * GAP + from, g = at(mx + a * cos + area.x, my + a * sin + area.y), k = r * count + (((n % count) + count) % count);
            if (g > 0) goals.set(k, Math.max(g, goals.get(k) ?? 0));
          }
        }
      };
      for (const b of open) light(b, (x, y) => Math.min(1, Math.max(0, 0.5 - outside(x, y, b) / 5)));
      const far = RINGS[RINGS.length - 1].reach;
      if (cursor.on) light({ x: cursor.x - far, y: cursor.y - far, w: far * 2, h: far * 2 }, (x, y) => ringGlow(Math.hypot(x - cursor.x, y - cursor.y)));

      // While the open tab is sliding, the stars behind it go out at once, so the eye sees one band move and not two fade.
      const trail = now < slidTill ? 0.055 : 0.3, half = bright!.width / 2;
      for (const k of goals.keys()) if (!glow.has(k)) glow.set(k, 0);
      for (const [k, was] of glow) {
        const goal = goals.get(k) ?? 0, g = ease(was, goal, dt, trail);
        if (g < 0.02 && !goal) {
          glow.delete(k);
          continue;
        }
        glow.set(k, g);
        const r = Math.floor(k / count), off = (r - rows / 2) * ROW, from = shift(r, clock), part = crossing(w / 2 - off * sin, h / 2 + off * cos, w, h);
        if (!part) continue;
        const first = Math.ceil((part[0] - from) / GAP), n = first + ((((k % count) - first) % count) + count) % count, a = n * GAP + from;
        if (a > part[1]) continue;
        const x = w / 2 + a * cos - off * sin, y = h / 2 + a * sin + off * cos;
        c.globalAlpha = g * hush(x, y);
        c.drawImage(bright!, x * dpr - half, y * dpr - half);
      }
      c.globalAlpha = 1;
    };
    const wake = () => {
      seen = !document.hidden && w > 1; // On a phone there is no sidebar, and no work.
      last = 0;
      if (seen && !raf) raf = requestAnimationFrame(frame);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const o = side.getBoundingClientRect();
      Object.assign(cursor, { x: e.clientX - o.x, y: e.clientY - o.y, on: true });
      livelyTill = performance.now() + 700;
    };
    const leave = () => { cursor.on = false; };

    size();
    const watch = new ResizeObserver(() => { size(); wake(); });
    watch.observe(side);
    const unwatch = watchMotion(() => { still = reducedMotion(); });
    side.addEventListener("pointermove", move);
    side.addEventListener("pointerleave", leave);
    document.addEventListener("visibilitychange", wake);
    wake();
    return () => {
      cancelAnimationFrame(raf);
      watch.disconnect();
      unwatch();
      side.removeEventListener("pointermove", move);
      side.removeEventListener("pointerleave", leave);
      document.removeEventListener("visibilitychange", wake);
    };
  }, [lit, quiet]);
  return <canvas ref={ref} className="pointer-events-none absolute inset-0 -z-10 size-full" aria-hidden />;
}
