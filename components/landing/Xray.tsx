"use client";

import { useEffect, useRef } from "react";
import { Check, ChevronsLeftRight, X } from "lucide-react";
import { StarGlyph } from "@/components/map/StarGlyph";
import { Frac } from "@/components/ui/Frac";
import { motionOK } from "@/components/ui/motion-client";

const PAPERS = [
  { id: "a", last: <><Frac n="8" d="6" top="slip" bottom="slip" /> = <Frac n="4" d="3" /></>, gap: "slope", found: "Run over rise. The idea of slope is upside down.", fix: "A short lesson on slope." },
  { id: "b", last: <><Frac n="6" d="8" /> = <Frac n="3" d="8" top="slip" /></>, gap: "fractions", found: "Slope is set up perfectly. Then only the top was halved.", fix: "Fractions first. Then slope." },
] as const;

const says = (x: number) => (x > 88 ? "Showing the marks" : x < 12 ? "Showing the reasons" : "Half marks, half reasons");

/** Two marked papers with an X-ray lying over them. Dragging it across shows what the red cross can't: why. */
export function Xray() {
  const box = useRef<HTMLDivElement>(null), slider = useRef<HTMLInputElement>(null), touched = useRef(false);
  const put = (x: number) => {
    box.current?.style.setProperty("--x", x.toFixed(2));
    slider.current?.setAttribute("aria-valuetext", says(x));
  };

  // Once, when it is first seen: the marks stand long enough to be read, then the X-ray slides in by itself. Side by
  // side it stops between the two papers. On a phone, where that would cut both in half, it covers them.
  useEffect(() => {
    const el = box.current, input = slider.current;
    if (!el || !input) return;
    const rest = window.matchMedia("(min-width: 768px)").matches ? 50 : 5;
    input.value = String(rest);
    if (!motionOK()) return put(rest);
    let raf = 0;
    const seen = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      seen.disconnect();
      const t0 = performance.now();
      const step = (now: number) => {
        if (touched.current) return;
        const t = Math.min(1, Math.max(0, (now - t0 - 900) / 1800)), k = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
        put(100 - (100 - rest) * k);
        if (t < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    }, { threshold: 0.4 });
    seen.observe(el);
    return () => {
      seen.disconnect();
      cancelAnimationFrame(raf);
    };
  }, []);

  const hold = () => (touched.current = true);
  return (
    <div ref={box} className="xray-box mt-10">
      <div className="mb-3 flex justify-between gap-6 text-sm font-semibold sm:text-base" aria-hidden>
        <span className="xray-marks">What the mark scheme sees</span>
        <span className="xray-why text-right text-indigo">What Asteria sees</span>
      </div>
      <div className="xray">
        <div className="xray-layer paper-side">{PAPERS.map((p) => <Paper key={p.id} p={p} />)}</div>
        <div className="xray-layer night-side on-night" aria-hidden>{PAPERS.map((p) => <Paper key={p.id} p={p} seen />)}</div>
        <div className="xray-edge" aria-hidden><span><ChevronsLeftRight size={22} /></span></div>
        <input ref={slider} type="range" min={0} max={100} step={1} defaultValue={50} aria-label="Slide the X-ray across both papers" aria-valuetext={says(50)} onPointerDown={hold} onKeyDown={hold} onChange={(e) => put(Number(e.target.value))} />
      </div>
      {/* What the X-ray layer says, for anyone who can't see it slide. */}
      <ul className="sr-only">{PAPERS.map((p) => <li key={p.id}>{p.found} The gap is in {p.gap}. {p.fix}</li>)}</ul>
    </div>
  );
}

function Paper({ p, seen = false }: { p: (typeof PAPERS)[number]; seen?: boolean }) {
  const line = (text: React.ReactNode, ok: boolean) => <span className="hand-line">{text}{seen && (ok ? <Check size={20} strokeWidth={3} className="text-mint" /> : null)}</span>;
  return (
    <div className="sheet-of-paper">
      <p className="text-[.95rem] font-semibold leading-snug sm:text-base">Find the slope of the line through (1, 2) and (9, 8).</p>
      <div className="hand mt-4 grid gap-1">
        {line("rise = 8 – 2 = 6", true)}
        {line("run = 9 – 1 = 8", true)}
        {line(<span className="flex items-center gap-[.35em]">slope = {p.last}</span>, false)}
      </div>
      {seen ? (
        <div className="verdict">
          <p className="font-display text-xl font-semibold leading-snug">{p.found}</p>
          <p className="mt-2 flex items-center gap-2 font-semibold text-[#ff9dbd]"><StarGlyph state="gap" tone="sky" /> {p.fix}</p>
        </div>
      ) : (
        <div className="verdict red-pen">
          <X size={62} strokeWidth={2.6} aria-label="Marked wrong" /> <span className="hand">0/1<br />Revise slope</span>
        </div>
      )}
    </div>
  );
}
