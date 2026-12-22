"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Medal } from "@/components/awards/Medal";
import { MiniMap } from "@/components/map/MiniMap";
import { MathText } from "@/components/ui/MathText";
import { motionOK } from "@/components/ui/motion-client";
import { demoGraph, demoMastery } from "@/lib/demo/calculus";
import { sampleDiagnostic } from "@/lib/demo/try";
import type { Mastery } from "@/lib/graph/types";
import { medalFor, TIER_NAME } from "@/lib/medals";
import { readPortions, testMap } from "@/lib/testmap";

const H3 = "text-[clamp(1.6rem,2.3vw,2rem)] font-bold";

/** How it works, in four working pieces of the real thing. Nothing here is a picture of the product. */
export function Loop() {
  return (
    <div className="mt-12 grid gap-4 lg:grid-cols-12">
      <Asks />
      <article className="rounded-[26px] bg-indigo p-6 text-white sm:p-9 lg:col-span-5">
        <h3 className={H3}>You teach it back.</h3>
        <p className="mt-3 text-[#eceeff]">Explain it to a classmate who missed the lesson. He asks about the part you skipped, and never hands you the answer.</p>
        <div className="mt-6 grid gap-2" aria-label="An example">
          <p className="ml-auto max-w-[85%] rounded-2xl rounded-br-sm bg-[#3b41c4] px-4 py-2.5">You just divide the top by 2.</p>
          <p className="max-w-[88%] rounded-2xl rounded-bl-sm bg-white px-4 py-2.5 text-ink">If I eat half a pizza and you change just one of the numbers, do I still have half?</p>
          <p className="ml-auto max-w-[85%] rounded-2xl rounded-br-sm bg-[#3b41c4] px-4 py-2.5">Oh. No, you have to divide both.</p>
        </div>
      </article>
      <Fills />
      <Scopes />
    </div>
  );
}

const question = sampleDiagnostic("slope").main;

/** The first question of the real diagnosis: every wrong answer is tied to its own mix-up. */
function Asks() {
  // It opens on a wrong answer, so there is already something to read.
  const [pick, setPick] = useState(() => question.options.findIndex((o) => o.text === "6"));
  const chosen = question.options[pick];
  return (
    <article className="grid gap-x-8 gap-y-6 rounded-[26px] bg-card p-6 ring-1 ring-line sm:p-9 md:grid-cols-2 lg:col-span-7">
      <div>
        <h3 className={H3}>Wrong answers are clues.</h3>
        <p className="mt-3 text-ink-2">Each one points to a particular mix-up, so the next question goes one level deeper only where you need it. Pick another and see.</p>
      </div>
      <fieldset>
        <legend className="font-display text-lg font-semibold leading-snug"><MathText text={question.prompt} /></legend>
        <div className="mt-3 grid grid-cols-4 gap-2 md:grid-cols-2">
          {question.options.map((o, i) => (
            <label key={o.text} className={`grid min-h-15 cursor-pointer place-items-center rounded-xl border-2 text-lg font-semibold transition-colors has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-indigo ${pick !== i ? "border-line hover:border-indigo" : o.correct ? "border-m-green bg-m-green/12" : "border-m-gap bg-m-gap/10"}`}>
              <input type="radio" name="clue" className="sr-only" checked={pick === i} onChange={() => setPick(i)} />
              <MathText text={o.text} maths />
            </label>
          ))}
        </div>
        <p className="mt-4 min-h-[4.6em] text-ink-2" aria-live="polite">
          {chosen.correct ? <><strong className="text-good">Right.</strong> Then it asks how sure you were, because a lucky guess isn&apos;t knowing.</> : <><strong className="text-bad">What that says:</strong> <MathText text={chosen.misconception} maths /></>}
        </p>
      </fieldset>
    </article>
  );
}

const TOTAL = 16;
/** A ring filling up, once, when it is first seen: a quarter for bronze, three fifths for silver, all of it for gold. */
function Fills() {
  const [green, setGreen] = useState(2);
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let timer = 0;
    const seen = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      seen.disconnect();
      if (!motionOK()) return setGreen(TOTAL);
      timer = window.setInterval(() => setGreen((n) => {
        if (n >= TOTAL) window.clearInterval(timer);
        return Math.min(TOTAL, n + 1);
      }), 230);
    }, { threshold: 0.6 });
    seen.observe(el);
    return () => {
      seen.disconnect();
      window.clearInterval(timer);
    };
  }, []);
  const states = Array.from({ length: TOTAL }, (_, i): Mastery => (i < green ? "green" : "untested")), { tier } = medalFor(green, TOTAL);
  return (
    <article ref={box} className="flex flex-col rounded-[26px] bg-sand p-6 sm:p-9 lg:col-span-5">
      <h3 className={H3}>Medals you can&apos;t fake.</h3>
      <p className="mt-3 text-ink-2">One tick for every idea in a subject. A tick lights up only when your answers prove it.</p>
      <div className="mt-auto flex items-center justify-center gap-7 pt-8" aria-hidden>
        <Medal key={tier} states={states} icon="calculator" size={148} turn={tier !== "none"} />
        <p className="w-32"><span className="block font-display text-2xl font-bold">{tier === "none" ? "Nearly" : TIER_NAME[tier]}</span><span className="text-ink-2 tabular-nums">{green} of {TOTAL} proven</span></p>
      </div>
    </article>
  );
}

/** The test map, reading what a visitor types. */
function Scopes() {
  const [text, setText] = useState("Chain rule, limits");
  const read = useMemo(() => readPortions(text, demoGraph), [text]);
  const small = useMemo(() => testMap(demoGraph, read.ids), [read]);
  const name = (id: string) => demoGraph.nodes.find((n) => n.id === id)?.name ?? id;
  const on = new Set(small.graph.nodes.map((n) => n.id));
  return (
    <article className="on-night grid items-center gap-6 rounded-[26px] bg-night p-6 sm:p-9 md:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:col-span-7">
      <div>
        <h3 className={H3}>Test on Friday?</h3>
        <p className="mt-3 text-[#c9cff5]">Type what&apos;s on it. The rest of the course falls away, leaving those topics and what they rest on.</p>
        <label htmlFor="landing-test" className="mt-5 block text-sm font-semibold text-[#c9cff5]">On the test</label>
        <input id="landing-test" value={text} maxLength={120} onChange={(e) => setText(e.target.value)} placeholder="Slope, tangent lines" autoComplete="off" className="mt-1.5 min-h-12 w-full rounded-xl bg-white/10 px-4 font-semibold text-white outline-none ring-1 ring-white/25 placeholder:text-[#aab4e6] focus:ring-2 focus:ring-[#c3c8ff]" />
        <p className="mt-2 min-h-[3em] text-sm text-[#c9cff5]" aria-live="polite">{read.ids.length ? `${small.topics.length} ${small.topics.length === 1 ? "topic" : "topics"}, resting on ${small.under.length} more.` : text.trim() ? "Nothing in this calculus sample by that name. Try slope, or the chain rule." : "A topic, a few of them, or a page range."}</p>
        <Link href="/try/test" className="inline-flex min-h-11 items-center gap-2 font-semibold underline-offset-4 hover:underline">Open the full test map <ArrowRight size={17} aria-hidden /></Link>
      </div>
      <MiniMap graph={demoGraph} mastery={demoMastery} only={on} size={1.75} name={small.topics} label={small.topics.length ? `A small map of ${small.topics.map(name).join(", ")}` : "An empty map"} shape="square" className="w-full" />
    </article>
  );
}
