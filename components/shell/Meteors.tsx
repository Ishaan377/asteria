"use client";

import { useEffect, useRef } from "react";
import { reducedMotion, watchMotion } from "@/components/map/effects";
import { watchMarks } from "@/lib/prefs";
import { curve, FALL, HEADS, launch, pixelFor, quiet, SHADES, storm, trail, turn, type Meteor } from "./meteor-rules";

/** A meteor painted once: its head in the bottom left corner, its tail running up to the opposite one. */
function paint(m: Meteor) {
  const width = m.tail + 2, height = Math.ceil(m.tail * FALL) + 2, canvas = Object.assign(document.createElement("canvas"), { width, height }), c = canvas.getContext("2d")!;
  c.fillStyle = SHADES[m.shade];
  for (const [x, y] of HEADS[m.head]) c.fillRect(x, height - 1 - y, 1, 1);
  for (let i = 2; i < m.tail; i++) {
    c.globalAlpha = trail(m, i);
    if (c.globalAlpha) c.fillRect(i, height - 1 - Math.round(i * FALL), 1, 1);
  }
  return canvas;
}

const switchedOn = () => document.documentElement.dataset.meteors !== "off";
/** When the next one sets off, on this page's own clock. It is kept out here so that a lesson in between doesn't start the wait again. */
let due = 0;

/**
 * Now and then a small pixel meteor shoots across the plain background, behind everything on the page. Each is one small
 * picture with a dot for every drawn pixel, scaled up by the browser so it stays square and simple, and the graphics chip
 * slides it across by itself. The page has nothing to do while they fly, however many there are, and only a timer in between.
 *
 * `mini` is the small picture of it in Settings: it fills the box it is in, and doesn't make anyone wait a minute.
 */
export function Meteors({ mini = false }: { mini?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = ref.current!, r = Math.random;
    let timer = 0, last = -1, on = switchedOn(), flights: Animation[] = [];
    // While building only: ?storm shows one at once, ?meteors makes the ordinary ones frequent.
    const ask = process.env.NODE_ENV === "production" || mini ? null : new URLSearchParams(window.location.search);
    const hurry = ask?.has("meteors") ? 0.03 : 1;

    /** Only ever one thing to wait for. */
    const later = (seconds: number, then: () => void) => {
      window.clearTimeout(timer);
      timer = window.setTimeout(then, seconds * 1000);
    };
    /** Hands them over in one go, waits included: every separate change would make the browser look the whole page over again. `choose` gets the pane's size in drawn pixels. */
    const go = (choose: (w: number, h: number) => Meteor[]) => {
      clear();
      const pixel = pixelFor(mini ? 0 : window.innerWidth, window.devicePixelRatio || 1), px = (n: number) => `${n * pixel}px`;
      const meteors = choose(Math.ceil(box.clientWidth / pixel), Math.ceil(box.clientHeight / pixel)), pictures = meteors.map((m) => {
        const picture = paint(m);
        Object.assign(picture.style, { left: px(m.x), top: px(m.y - picture.height), width: px(picture.width), height: px(picture.height) });
        return picture;
      });
      box.append(...pictures);
      flights = meteors.map((m, i) => pictures[i].animate({ transform: ["none", `translate(${px(-m.path)}, ${px(m.path * FALL)})`] }, { delay: m.wait * 1000, duration: m.seconds * 1000, easing: `cubic-bezier(${curve(m)})`, fill: "both" }));
      last = meteors[meteors.length - 1].shade;
      const longest = meteors.reduce((a, m, i) => (m.wait + m.seconds > meteors[a].wait + meteors[a].seconds ? i : a), 0);
      flights[longest].onfinish = () => {
        clear();
        if (!mini) due = performance.now() + quiet(r) * 1000 * hurry;
        rest();
      };
    };
    const clear = () => {
      flights.forEach((f) => f.cancel());
      flights = [];
      box.replaceChildren();
    };
    const rest = () => {
      if (!on) return;
      if (mini) return later(2.5 + r() * 3, () => go((w, h) => [launch(w, h, r, last)]));
      const now = performance.now();
      // Someone who has just arrived is somewhere in the middle of a wait. One that came due while they were elsewhere comes soon after they are back.
      due ||= now + (4 + r() * 46) * 1000;
      later(Math.max((2 + r() * 4) * hurry, (due - now) / 1000), () => go((w, h) => turn(w, h, r, last)));
    };
    const stop = () => {
      window.clearTimeout(timer);
      clear();
    };
    /** Nothing falls in a tab nobody is looking at, or for someone who asked for less motion. */
    const wake = () => {
      stop();
      if (document.hidden || reducedMotion()) return;
      if (ask?.has("storm")) later(0.9, () => go((w, h) => storm(w, h, r)));
      else rest();
    };
    /** Switched on in Settings, it shows at once what it does. Switched off, nothing new sets off and the stylesheet fades what is there. */
    const flip = () => {
      if (on === switchedOn()) return;
      on = !on;
      window.clearTimeout(timer);
      if (on && !reducedMotion()) later(0.15, () => go((w, h) => (mini ? [0, 0.4, 0.9] : [0]).map((wait) => ({ ...launch(w, h, r), wait }))));
    };

    const unwatch = [watchMotion(wake), watchMarks(flip, "meteors")];
    document.addEventListener("visibilitychange", wake);
    wake();
    return () => {
      stop();
      unwatch.forEach((end) => end());
      document.removeEventListener("visibilitychange", wake);
    };
  }, [mini]);
  return <div ref={ref} className={`meteors ${mini ? "mini" : ""}`} aria-hidden />;
}
