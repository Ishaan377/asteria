"use client";

import { useRef, useState } from "react";
import { Check } from "lucide-react";
import { Frac } from "@/components/ui/Frac";
import type { exampleFigure, Point2 } from "@/lib/maths";
import { BarDrawing, frameOf, LineDrawing, Slope, U } from "./Figure";

type Toy = NonNullable<ReturnType<typeof exampleFigure>>;
/** The key idea as something to push around, using the numbers of the lesson's own worked example. */
export function Play({ toy }: { toy: Toy }) {
  return toy.kind === "line" ? <PlayLine {...toy} /> : <PlayFraction {...toy} />;
}

function PlayLine({ a: a0, b: b0 }: { a: Point2; b: Point2 }) {
  const [at, setAt] = useState([a0, b0]);
  const svg = useRef<SVGSVGElement>(null);
  const [frame] = useState(() => frameOf(a0, b0, 2));
  const [a, b] = at, rise = b.y - a.y, run = b.x - a.x, met = rise === -run;
  const put = (i: number, x: number, y: number) => setAt((now) => {
    const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(v)));
    // The points never pass each other, so the run stays at least one square.
    const p = { x: i ? clamp(x, now[0].x + 1, frame.x1) : clamp(x, frame.x0, now[1].x - 1), y: clamp(y, frame.y0, frame.y1) };
    return p.x === now[i].x && p.y === now[i].y ? now : now.map((q, j) => (j === i ? p : q));
  });
  const drag = (i: number) => (e: React.PointerEvent) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId) || !svg.current) return;
    const r = svg.current.getBoundingClientRect(), k = r.width / ((frame.x1 - frame.x0) * U + 6);
    put(i, frame.x0 + ((e.clientX - r.left) / k - 3) / U, frame.y1 - ((e.clientY - r.top) / k - 3) / U);
  };
  const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
  return (
    <div className="grid gap-3">
      <LineDrawing svg={svg} a={a} b={b} frame={frame}>
        {at.map((p, i) => (
          <g
            key={i} role="button" tabIndex={0} className="ln-grab" aria-label={`Point at ${p.x} across, ${p.y} up. Move it with the arrow keys.`} transform={`translate(${(p.x - frame.x0) * U} ${(frame.y1 - p.y) * U})`}
            onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)} onPointerMove={drag(i)}
            onKeyDown={(e) => {
              const step = ARROWS[e.key];
              if (!step) return;
              e.preventDefault();
              put(i, p.x + step[0], p.y + step[1]);
            }}
          >
            <circle r="24" fill="transparent" /><circle r="13" className="ln-halo" /><circle r="7.5" className="ln-dot" />
          </g>
        ))}
      </LineDrawing>
      <p className="flex min-h-12 flex-wrap items-center gap-x-2 text-lg font-semibold" aria-live="polite">slope = <Frac n={String(rise).replace("-", "−")} d={run} /> = <span><Slope rise={rise} run={run} /></span></p>
      <p className={`flex min-h-12 items-start gap-2 text-sm ${met ? "font-semibold text-good" : "text-ink-2"}`}>
        {met ? <><Check size={18} className="shrink-0" aria-hidden /> That&apos;s −1. It goes down as far as it goes across.</> : "Drag either point. Can you make the slope −1?"}
      </p>
    </div>
  );
}

function PlayFraction({ n, d, by }: { n: number; d: number; by: number }) {
  const [top, setTop] = useState(false), [bottom, setBottom] = useState(false);
  const now = { n: top ? n / by : n, d: bottom ? d / by : d }, moved = top || bottom, same = top === bottom;
  const says = !moved ? "Divide the top, the bottom, or both. Watch the length." : same ? "Same length. Fewer, bigger pieces, but the same amount." : top ? "Shorter. Dividing only the top makes it a smaller number." : "Longer. Dividing only the bottom makes it a bigger number.";
  return (
    <div className="grid gap-4">
      <div className="grid grid-cols-[2.4rem_minmax(0,1fr)] items-center gap-x-3 gap-y-3">
        <span className="justify-self-center text-lg font-semibold"><Frac n={n} d={d} /></span><BarDrawing n={n} d={d} />
        <span className="justify-self-center self-start pt-0.5 text-lg font-semibold"><Frac n={now.n} d={now.d} /></span>
        <div className="min-h-[3.2rem]"><BarDrawing {...now} tone={same ? "good" : "bad"} /></div>
      </div>
      <div className="flex flex-wrap gap-2">
        {([["top", top, setTop], ["bottom", bottom, setBottom]] as const).map(([name, on, set]) => (
          <button key={name} type="button" data-guide={name} className={`btn btn-sm ${on ? "btn-on" : "btn-soft"}`} aria-pressed={on} onClick={() => set(!on)}>{on && <Check size={16} aria-hidden />} {name} ÷ {by}</button>
        ))}
      </div>
      <p className={`min-h-12 text-sm ${!moved ? "text-ink-2" : same ? "font-semibold text-good" : "font-semibold text-bad"}`} aria-live="polite">{says}</p>
    </div>
  );
}
