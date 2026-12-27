"use client";

import { Fragment, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Magnetic } from "./Magnetic";
import { Wordmark } from "@/components/brand/Logo";
import { Map3D } from "@/components/map/Map3D";
import { demoGraph, demoMastery } from "@/lib/demo/calculus";
import { rootCauseOf } from "@/lib/graph/chain";
import { recoveryPath } from "@/lib/graph/unlock";

const name = (id: string) => demoGraph.nodes.find((n) => n.id === id)?.name ?? id;

/** What this sample student should do about the concept a visitor picked. */
function answerFor(id: string) {
  const root = rootCauseOf(demoGraph, demoMastery, id);
  if (!root) return { path: [id], start: null, line: "Nothing is missing underneath it." };
  if (root === id) return { path: [id], start: id, line: "Everything it needs is already in place." };
  const path = recoveryPath(demoGraph, root, id);
  return { path, start: root, line: `${path.length - 1} ${path.length === 2 ? "step" : "steps"} underneath.` };
}

const HEADLINE = "Find the gap behind the gap.".split(" ");

/** The opening: the product doing its one job. Pick what you're stuck on and the map traces it back to the gap. */
export function Hero() {
  const [picked, setPicked] = useState("chain-rule");
  const a = answerFor(picked);
  return (
    <section className="on-night relative isolate overflow-hidden bg-night [--logo-root:#63e6be]">
      <header className="relative z-10 mx-auto flex max-w-[1560px] items-center justify-between gap-4 px-5 py-5 md:px-10">
        <Wordmark />
        <nav aria-label="Main" className="flex items-center gap-1 sm:gap-2">
          <a href="#how" className="hidden min-h-11 items-center px-4 font-semibold text-[#c9cff5] hover:text-white sm:inline-flex">How it works</a>
          <Link href="/login" className="btn btn-ghost btn-sm">Sign in</Link>
        </nav>
      </header>

      <div className="relative mx-auto grid max-w-[1560px] lg:min-h-[max(600px,calc(100svh-84px))] lg:grid-cols-[minmax(0,46fr)_minmax(0,54fr)]">
        <div className="hero-words relative z-10 px-5 pb-6 pt-8 md:px-10 lg:self-center lg:pb-40 lg:pt-0">
          <h1 className="text-[clamp(50px,6.7vw,108px)] font-bold leading-[0.94] tracking-[-0.045em]">{HEADLINE.map((w, i) => <Fragment key={i}><span className="word"><span style={{ animationDelay: `${i * 60}ms` }}>{w}</span></span>{" "}</Fragment>)}</h1>
          <p className="rise mt-7 max-w-[27em] text-[clamp(17px,1.35vw,20px)] leading-relaxed text-[#c9cff5]" style={{ animationDelay: ".3s" }}>
            Asteria turns your notes into a map of what depends on what. When a topic won&apos;t click, it finds the idea you&apos;re missing underneath and walks you back up.
          </p>
          <div className="rise mt-8 flex flex-wrap gap-3" style={{ animationDelay: ".4s" }}>
            <Magnetic href="/try?guide=on">Take the 3-minute tour <ArrowRight size={18} aria-hidden /></Magnetic>
            <Link href="/login" className="btn btn-ghost">Use my own notes</Link>
          </div>
        </div>
        <div className="relative lg:-ml-[9%]">
          <div className="sky-fade [--fade:18%]">
            <Map3D nodes={demoGraph.nodes} links={demoGraph.links} mastery={demoMastery} highlight={a.path} selectedId={picked} onSelect={setPicked} height="clamp(400px, calc(100svh - 84px), 860px)" autoRotate springy insetBottom={150} margin={54}
              label="Sample map from calculus notes. Pick a concept to see the gap underneath it." />
          </div>
        </div>
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[clamp(64px,9vw,132px)] overflow-visible" aria-hidden><div className="horizon" /></div>
      <div className="relative z-10 mx-auto -mt-[128px] max-w-[1560px] px-5 pb-[clamp(56px,7vw,104px)] md:px-10 lg:-mt-[104px]">
        <div className="ml-auto flex max-w-[700px] flex-wrap items-center gap-x-6 gap-y-1 rounded-[22px] bg-[#1c2257] px-6 py-4 shadow-[0_24px_60px_-20px_#070918]" aria-live="polite">
          <p className="font-display text-[1.35rem] font-semibold leading-snug">
            Stuck on {name(picked)}? {a.start ? <span className="text-[#ff9dbd]">{a.start === picked ? `The gap is right there.` : `Start with ${name(a.start)}.`}</span> : <span className="text-mint">It&apos;s solid.</span>}
          </p>
          <p className="text-sm text-[#c9cff5]">{a.line} Pick any star to trace it.</p>
        </div>
      </div>
    </section>
  );
}
