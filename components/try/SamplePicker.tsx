"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { demoGraph } from "@/lib/demo/calculus";
import { play } from "@/lib/sound";
import { masteryCounts } from "@/lib/focus";
import { nextStep, sampleStart } from "@/lib/demo/start";
import { Legend } from "@/components/map/Legend";
import { Map3D } from "@/components/map/Map3D";
import { StarGlyph } from "@/components/map/StarGlyph";
import { GuideInvite } from "./Guide";
import { useSample } from "./SampleProvider";

/** The way in: the sample map itself. Pick the star you're stuck on, or take the suggested one. */
export function SamplePicker() {
  const { session } = useSample();
  const router = useRouter();
  const [going, setGoing] = useState<string | null>(null);
  const counts = masteryCounts(demoGraph, session.mastery);
  const started = counts.untested < counts.total;
  const next = started ? nextStep(session) : sampleStart;
  const ask = (id: string) => {
    play("select");
    setGoing(id);
    router.push(`/try/rootcause?node=${id}`);
  };
  return (
    <div className="mx-auto max-w-[1360px] px-4 pt-7 sm:px-6 lg:px-8">
      <h1 className="text-[clamp(34px,4vw,54px)] font-bold leading-none">{started ? "Where to next?" : "What are you stuck on?"}</h1>
      <p className="mt-3 max-w-[38em] text-lg text-ink-2">
        {started
          ? <><strong className="text-ink">{counts.green} of {counts.total}</strong> concepts understood so far, from your own answers.</>
          : "This is a calculus course, drawn as what builds on what. Pick the topic that won't click, and a few questions will find what's missing under it."}
      </p>
      {!started && <GuideInvite />}
      <section aria-label="Sample map" className="mt-5 overflow-clip rounded-[26px] bg-card ring-1 ring-line">
        <div className="bg-night">
          <Map3D
            nodes={demoGraph.nodes} links={demoGraph.links} mastery={session.mastery} height="clamp(320px, calc(100svh - 400px), 640px)" selectedId={next.nodeId} onSelect={ask}
            label={`Sample map, ${demoGraph.nodes.length} concepts. Use the arrow keys to move between them and Enter to pick the one you're stuck on.`}
          />
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3 px-5 py-4 sm:px-6">
          <div className="min-w-52 flex-1">
            <p className="flex items-center gap-2 font-display text-xl font-bold">{(session.mastery[next.nodeId] ?? "untested") !== "untested" && <StarGlyph state={session.mastery[next.nodeId]} />}{next.title}</p>
            <p className="mt-0.5 text-sm text-muted">{next.note}</p>
          </div>
          <Link href={next.href} data-guide="start" className="btn btn-primary max-sm:w-full">{next.action} <ArrowRight size={18} aria-hidden /></Link>
        </div>
      </section>
      <p className="sr-only" role="status">{going ? `Opening ${demoGraph.nodes.find((n) => n.id === going)?.name}` : ""}</p>
      {started && <div className="mt-3"><Legend counts={counts} /></div>}
      <details className="group mt-2">
        <summary className="flex min-h-13 w-fit cursor-pointer items-center font-semibold text-ink-2">Pick from a list instead</summary>
        <ul className="flex flex-wrap gap-2 pb-2">
          {demoGraph.nodes.map((n) => (
            <li key={n.id}><Link href={`/try/rootcause?node=${n.id}`} className="chip min-h-11 px-4"><StarGlyph state={session.mastery[n.id] ?? "untested"} /> {n.name}</Link></li>
          ))}
        </ul>
      </details>
    </div>
  );
}
