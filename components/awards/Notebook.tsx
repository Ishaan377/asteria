"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { Classmate } from "@/components/classmate/Classmate";
import { MathText } from "@/components/ui/MathText";
import { doodleFor, marginFor, type NotePage } from "@/lib/notebook";
import { formatDay } from "@/lib/planner";
import { Doodle } from "./Doodle";

/** The wire along the top of the pad. */
const Coil = () => <span className="pad-coil" aria-hidden>{Array.from({ length: 13 }, (_, i) => <i key={i} />)}</span>;

/** One page in his handwriting. `writing` puts it down word by word, for the moment he has just understood it. */
function Leaf({ page, n, writing = false }: { page: NotePage; n: number; writing?: boolean }) {
  const words = page.words.split(" ");
  return (
    <div className={`leaf-face ${writing ? "leaf-writing" : ""}`} style={{ "--words": words.length } as React.CSSProperties}>
      <h3 className="hand leaf-name"><span>{page.name}</span></h3>
      {writing
        ? <p className="hand leaf-words"><span className="sr-only">{page.words}</span><span aria-hidden>{words.map((w, i) => <span key={i} className="pen" style={{ "--i": i } as React.CSSProperties}>{w} </span>)}</span></p>
        : <p className="hand leaf-words"><MathText text={page.words} /></p>}
      <p className="hand leaf-from">you taught me this{page.day && `, ${formatDay(`${page.day}T12:00`)}`}</p>
      <Doodle kind={doodleFor(page.name)} className="leaf-doodle" />
      <p className="hand leaf-margin" aria-hidden>{marginFor(n)}</p>
    </div>
  );
}

/** Shown when an explanation has got through to him: he writes it down there and then. */
export function WritesItDown({ page, n, href }: { page: NotePage; /** How many pages came before it. */ n: number; href: string }) {
  return (
    <section className="grid items-center gap-x-10 gap-y-6 rounded-[26px] bg-[#dde1ff] px-5 py-8 sm:px-9 md:grid-cols-[minmax(0,400px)_minmax(0,1fr)]" aria-labelledby="wrote-h">
      <div className="pad"><Coil /><div className="leaf"><Leaf page={page} n={n} writing /></div></div>
      <div>
        <h3 id="wrote-h" className="font-display text-[clamp(26px,3vw,36px)] font-bold leading-[1.08]">He&apos;s writing that down.</h3>
        <p className="mt-3 max-w-[30em] text-ink-2">In your words, not the AI&apos;s. It&apos;s yours to read back the night before a test.</p>
        <Link href={href} className="btn btn-soft mt-5 bg-card">Open his notebook <ArrowRight size={18} aria-hidden /></Link>
      </div>
    </section>
  );
}

/** Everything a student has taught Aster. The pages flip up over the wire, like a reporter's pad. */
export function Notebook({ pages, teach }: { pages: NotePage[]; /** Where to teach him something. */ teach: string }) {
  const [at, setAt] = useState(0), [turned, setTurned] = useState(0), last = pages.length - 1, page = pages[Math.min(at, last)];
  const turn = (to: number) => {
    if (to === at) return;
    setAt(to);
    setTurned((n) => n + 1);
  };
  // He remembers each page with a little start, and is pleased with himself for a moment.
  const [proud, setProud] = useState(false);
  useEffect(() => {
    if (!turned) return;
    const on = window.setTimeout(() => setProud(true), 260), off = window.setTimeout(() => setProud(false), 2200);
    return () => { window.clearTimeout(on); window.clearTimeout(off); };
  }, [turned]);
  return (
    <section id="notebook" className="mt-14 scroll-mt-6" aria-labelledby="notebook-h">
      <div className="relative grid items-start gap-x-12 gap-y-8 overflow-hidden rounded-[26px] bg-[#dde1ff] px-5 pb-9 pt-8 sm:px-9 md:grid-cols-[minmax(0,430px)_minmax(0,1fr)]">
        <div>
          <div className="pad">
            <Coil />
            {pages.length ? pages.map((p, i) => (
              // Only the pages near the top are really there. The rest of the pad is its thickness.
              i >= at - 1 && i <= at + 2 && (
                <article key={p.nodeId} className="leaf" data-over={i < at || undefined} style={{ zIndex: pages.length - i }} aria-hidden={i !== at} inert={i !== at}>
                  <Leaf page={p} n={last - i} />
                </article>
              )
            )) : (
              <div className="leaf"><div className="leaf-face"><h3 className="hand leaf-name"><span>Things I know now</span></h3><p className="hand leaf-words">1.</p><Doodle kind="plane" className="leaf-doodle" /><p className="hand leaf-margin" aria-hidden>{marginFor(0)}</p></div></div>
            )}
          </div>
          {pages.length > 1 && (
            <div className="mt-5 flex items-center justify-center gap-3">
              <button type="button" className="tool-icon bg-card" onClick={() => turn(Math.max(0, at - 1))} disabled={at === 0} aria-label="Newer page"><ChevronLeft size={20} aria-hidden /></button>
              <p className="min-w-24 text-center text-sm font-semibold tabular-nums" aria-live="polite"><span className="sr-only">{page.name}, page </span>{at + 1} of {pages.length}</p>
              <button type="button" className="tool-icon bg-card" onClick={() => turn(Math.min(last, at + 1))} disabled={at === last} aria-label="Older page"><ChevronRight size={20} aria-hidden /></button>
            </div>
          )}
        </div>
        <div className="md:pt-3">
          <h2 id="notebook-h" className="text-[clamp(28px,3vw,40px)] font-bold leading-[1.05]">Aster&apos;s notebook</h2>
          {pages.length ? (
            <>
              <p className="mt-3 max-w-[32em] text-ink-2">{pages.length === 1 ? "One thing you taught him" : `${pages.length} things you taught him`}, in your own words. Read it the night before a test.</p>
              <ul className="mt-6 grid max-w-[420px]">
                {pages.map((p, i) => (
                  <li key={p.nodeId}><button type="button" className={`pad-tab ${i === at ? "pad-tab-on" : ""}`} aria-current={i === at || undefined} onClick={() => turn(i)}><span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{p.name}</span>{p.day && <span className="shrink-0 text-sm font-normal text-muted">{formatDay(`${p.day}T12:00`)}</span>}</button></li>
                ))}
              </ul>
            </>
          ) : (
            <p className="mt-3 max-w-[30em] text-ink-2">Empty so far. Explain something well enough and he&apos;ll write it down, in your words.</p>
          )}
          <Link href={teach} className={`btn relative mt-6 ${pages.length ? "btn-soft bg-card" : "btn-primary"}`}>{pages.length ? "Teach him something else" : "Teach him something"} <ArrowRight size={18} aria-hidden /></Link>
        </div>
        <span className="absolute -bottom-36 -right-10 hidden size-[340px] rounded-full bg-[#c3c9ff] xl:block" aria-hidden />
        <Classmate pose={!pages.length ? "shy" : proud ? "gotit" : "listen"} watch className="pointer-events-none absolute -bottom-24 right-6 hidden h-[400px] w-[260px] xl:block" />
      </div>
    </section>
  );
}
