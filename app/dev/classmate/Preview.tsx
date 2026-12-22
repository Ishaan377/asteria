"use client";

import { useEffect, useState } from "react";
import type { PoseName } from "@/components/classmate/actor";
import { capable } from "@/components/classmate/capable";
import { Classmate } from "@/components/classmate/Classmate";

const NAMES: Record<PoseName, string> = { hello: "Waving", listen: "Listening", ask: "Asking", think: "Thinking", unclear: "Unclear", surprised: "Surprised", gotit: "I get it!", shy: "Shy" };
const ORDER = Object.keys(NAMES) as PoseName[];

export function Preview() {
  const [pose, setPose] = useState<PoseName>("hello"), [auto, setAuto] = useState(true), [night, setNight] = useState(false), [pick, setPick] = useState<{ solid: boolean; why: string } | null>(null);
  useEffect(() => { const id = window.setTimeout(() => setPick(capable()), 0); return () => window.clearTimeout(id); }, []);
  useEffect(() => {
    if (!auto) return;
    const id = window.setTimeout(() => setPose((p) => ORDER[(ORDER.indexOf(p) + 1) % ORDER.length]), 3400);
    return () => window.clearTimeout(id);
  }, [auto, pose]);
  return (
    <main id="main" className="mx-auto w-full max-w-6xl px-4 py-10">
      <h1 className="text-[clamp(30px,4vw,48px)] font-bold">Aster, in 3D and 2D</h1>
      <p className="mt-2 text-ink-2">Same poses, same timing. Move your mouse and he looks at it.{pick && <> This computer gets <strong>{pick.solid ? "3D" : "2D"}</strong> ({pick.why}).</>}</p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {(["solid", "flat"] as const).map((v) => (
          <figure key={v} className={`rounded-[28px] ring-1 ring-line ${night ? "bg-night text-white" : "bg-card"}`}>
            <Classmate pose={pose} version={v} watch className="h-[min(56vh,520px)]" />
            <figcaption className="pb-4 text-center font-semibold">{v === "solid" ? "3D" : "2D"}</figcaption>
          </figure>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        {ORDER.map((p) => <button key={p} className={`btn btn-sm ${pose === p ? "btn-primary" : "btn-soft"}`} aria-pressed={pose === p} onClick={() => { setAuto(false); setPose(p); }}>{NAMES[p]}</button>)}
        <button className={`btn btn-sm ${auto ? "btn-primary" : "btn-ghost"}`} aria-pressed={auto} onClick={() => setAuto((a) => !a)}>{auto ? "Playing" : "Play through"}</button>
        <button className={`btn btn-sm ${night ? "btn-primary" : "btn-ghost"}`} aria-pressed={night} onClick={() => setNight((n) => !n)}>Dark background</button>
      </div>
    </main>
  );
}
