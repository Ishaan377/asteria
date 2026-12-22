"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Medal } from "@/components/awards/Medal";
import { TabLink } from "@/components/shell/tabs";
import { demoGraph } from "@/lib/demo/calculus";
import { sampleSubject } from "@/lib/demo/subject";
import { medalFor, nextMedal } from "@/lib/medals";
import { useSample } from "./SampleProvider";

/** Who you are here: a guest, with whatever this tab has seen you prove. */
export function SampleAccount() {
  const { session, ready } = useSample();
  const s = sampleSubject(session.mastery), green = s.states.filter((x) => x === "green").length;
  const proven = demoGraph.nodes.filter((n) => session.mastery[n.id] === "green").map((n) => n.name);
  return (
    <div className="grid max-w-3xl gap-8 px-4 pb-6 pt-8 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-center gap-5">
        <span className="grid size-20 shrink-0 place-items-center rounded-full bg-dusk font-display text-4xl font-bold text-white" aria-hidden>G</span>
        <div>
          <h1 className="text-[clamp(30px,3.4vw,42px)] font-bold">Guest</h1>
          <p className="mt-1 text-ink-2">Trying the sample. Everything stays in this tab and goes when you close it.</p>
        </div>
      </header>
      <section aria-labelledby="proven-h" className="border-y border-line py-6">
        <div className="flex flex-wrap items-center gap-6">
          {ready && <Medal states={s.states} icon={s.icon} color={s.color} size={104} name="medal-calculus" />}
          <div className="min-w-0 flex-1 basis-60">
            <h2 id="proven-h" className="font-display text-xl font-semibold">{proven.length ? `You've proven ${proven.length} of ${s.states.length} concepts.` : "Nothing proven yet. Your first diagnosis changes that."}</h2>
            {proven.length > 0 && <p className="mt-1 text-ink-2">{proven.join(", ")}. {nextMedal(medalFor(green, s.states.length))}.</p>}
            <TabLink href="/try/medals" className="mt-1 inline-flex min-h-11 items-center gap-1.5 font-semibold text-indigo underline-offset-4 hover:underline">Your medals <ArrowRight size={16} aria-hidden /></TabLink>
          </div>
        </div>
      </section>
      <section aria-labelledby="keep-h">
        <h2 id="keep-h" className="text-xl font-bold">Make it yours</h2>
        <p className="mt-2 max-w-[38em] text-ink-2">With an account, Asteria builds a map from your own notes, remembers your mix-ups, and brings each concept back before you forget it. You can start as a guest there too.</p>
        <Link href="/login" className="btn btn-primary mt-4">Use my own notes <ArrowRight size={18} aria-hidden /></Link>
      </section>
    </div>
  );
}
