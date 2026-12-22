"use client";

import { useEffect, useRef, useState } from "react";
import { RotateCw } from "lucide-react";
import { motionOK } from "@/components/ui/motion-client";

/** Real prerequisites from different subjects: what someone is stuck on, and what tends to be missing under it. */
const PAIRS = [
  ["Chain rule", "Fractions"], ["Ohm's law", "Ratios"], ["Recursion", "Functions"], ["Natural selection", "Inheritance"], ["Compound interest", "Percentages"], ["Trigonometry", "Similar triangles"],
] as const;
const WIDE = 17;
const LETTERS = " ABCDEFGHIJKLMNOPQRSTUVWXYZ'";
const cells = (s: string) => s.toUpperCase().padEnd(WIDE).split("");

/** A departures board. Three flips by itself while it is on screen, then only when asked. */
export function Board() {
  const [at, setAt] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current;
    if (!el || !motionOK()) return;
    let timer = 0, turns = 0;
    const seen = new IntersectionObserver(([e]) => {
      window.clearInterval(timer);
      if (!e.isIntersecting || turns >= 3) return;
      timer = window.setInterval(() => {
        setAt((i) => (i + 1) % PAIRS.length);
        if (++turns >= 3) window.clearInterval(timer);
      }, 3400);
    }, { threshold: 0.6 });
    seen.observe(el);
    return () => {
      seen.disconnect();
      window.clearInterval(timer);
    };
  }, []);
  const [stuck, start] = PAIRS[at];
  return (
    <div ref={box}>
      <p className="sr-only" aria-live="polite">Stuck on {stuck}? Start with {start}.</p>
      <div className="grid gap-3 font-display text-lg font-semibold text-[#c9cff5]" aria-hidden>
        <p>Stuck on</p>
        <Row text={stuck} />
        <p className="mt-3">Start with</p>
        <Row text={start} tone="mint" />
      </div>
      <button className="mt-5 inline-flex min-h-11 items-center gap-2 font-semibold text-[#c9cff5] hover:text-white" onClick={() => setAt((i) => (i + 1) % PAIRS.length)}><RotateCw size={17} aria-hidden /> Another subject</button>
    </div>
  );
}

function Row({ text, tone = "" }: { text: string; tone?: string }) {
  return <div className={`board ${tone}`}>{cells(text).map((c, i) => <Flap key={i} to={c} wait={i * 26} />)}</div>;
}

/** One letter. It turns through a few others on the way, like the real thing, and lands exactly on its own. */
function Flap({ to, wait }: { to: string; wait: number }) {
  const [now, setNow] = useState(to), shown = useRef(to), face = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (shown.current === to) return;
    const timers: number[] = [];
    const from = Math.max(0, LETTERS.indexOf(shown.current)), goal = Math.max(0, LETTERS.indexOf(to));
    const steps = motionOK() ? 5 : 1, way = (goal - from + LETTERS.length) % LETTERS.length;
    for (let s = 1; s <= steps; s++) {
      timers.push(window.setTimeout(() => {
        const letter = s === steps ? to : LETTERS[(from + Math.round((way * s) / steps)) % LETTERS.length];
        shown.current = letter;
        setNow(letter);
        if (steps > 1) face.current?.animate([{ transform: "rotateX(-88deg)" }, { transform: "rotateX(0)" }], { duration: 74, easing: "ease-out" });
      }, wait + s * 78));
    }
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [to, wait]);
  return <span className="flap"><span ref={face}>{now}</span></span>;
}
