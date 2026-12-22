"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { StackObject } from "@/components/landing/Stack";
import { pose, STILL } from "@/components/landing/stack-pose";
import { Map3D } from "@/components/map/Map3D";
import { Ticks } from "@/components/ui/Ticks";
import { FirstNotes } from "@/components/upload/FirstNotes";
import { estimateMinutes } from "@/lib/graph/unlock";
import type { Graph, Mastery } from "@/lib/graph/types";
import type { NextMove } from "@/lib/focus";
import { masteryCounts } from "@/lib/focus";
import { orderedStates } from "@/lib/states";

export type HeroMap = { id: string; title: string; subjectName: string; graph: Graph; mastery: Record<string, Mastery> };

/** What to do next, why, and the button that does it. Shared by Home and the subject page. */
export function copyFor(move: NextMove, name: (id: string) => string, mapId: string | null) {
  switch (move.kind) {
    case "lesson":
      return {
        title: `Start with ${name(move.nodeId)}`,
        line: move.unlocks
          ? `It's your biggest gap. Fix it and ${move.unlocks} ${move.unlocks === 1 ? "concept" : "concepts"} above it stop being blocked.`
          : "Your answers showed a gap here. A short lesson, then a fresh question.",
        action: "Start the lesson",
        href: `/app/map/${mapId}/lesson?node=${encodeURIComponent(move.nodeId)}`,
      };
    case "teachback":
      return {
        title: `Explain ${name(move.nodeId)}`,
        line: "You got it right, but with some doubt. Saying it in your own words is the quickest way to make it stick.",
        action: "Explain it back",
        href: `/app/map/${mapId}/teachback?node=${encodeURIComponent(move.nodeId)}`,
      };
    case "diagnose":
      return {
        title: `Check ${name(move.nodeId)}`,
        line: "A few questions will show whether something underneath needs work first.",
        action: "Start the check",
        href: `/app/map/${mapId}/rootcause?node=${encodeURIComponent(move.nodeId)}`,
      };
    case "done":
      return {
        title: "You understand all of it",
        line: "Quick one-question checks will bring back anything that starts to slip.",
        action: "Open the map",
        href: `/app/map/${mapId}`,
      };
    case "upload":
      return {
        title: "Drop in your notes",
        line: "A PDF or pasted text. Asteria maps how the ideas connect, then finds the one you're missing.",
        action: "Add a subject",
        href: "/app/subjects",
      };
  }
}

/** The one thing to do now, set into the student's own map. */
export function NextMoveHero({ map, move, due = [], subject }: { map: HeroMap | null; move: NextMove; due?: string[]; subject?: string }) {
  const router = useRouter();
  const name = (id: string) => map?.graph.nodes.find((n) => n.id === id)?.name ?? id;
  const revise = due.length > 0 && (move.kind === "done" || move.kind === "diagnose");
  const c = revise
    ? { title: `Do you still know ${due[0]}?`, line: `One question per concept. ${due.length === 1 ? "One is" : `${due.length} are`} due today.`, action: "Start revision", href: "/app/review" }
    : move.kind === "upload" && subject
      ? { title: "Finish your first map", line: "Your subject is saved. Open it to add notes, or to turn the ones you have into a map.", action: "Open it", href: `/app/subjects/${subject}` }
      : copyFor(move, name, map?.id ?? null);
  const focus = !revise && "nodeId" in move ? move.nodeId : null;
  const minutes = revise ? due.length : move.kind === "diagnose" ? 3 : focus && map ? estimateMinutes([focus], map.mastery) : 0;
  const counts = map ? masteryCounts(map.graph, map.mastery) : null;
  // Nothing here yet: the first notes go in right on this card.
  const start = !map && !subject && !revise;

  return (
    <section aria-labelledby="move-h" className="on-night relative isolate overflow-hidden rounded-[26px] bg-night">
      <div className={`grid ${map ? "lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]" : "lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]"}`}>
        <div className="flex min-w-0 flex-col justify-center px-6 pb-2 pt-9 sm:px-10 lg:py-12">
          <h1 id="move-h" className="text-[clamp(34px,4vw,54px)] font-bold leading-none [overflow-wrap:anywhere]">{c.title}</h1>
          <p className="mt-4 max-w-[30em] text-[1.08rem] text-[#c9cff5]">{c.line}</p>
          <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3 empty:hidden">
            {!start && <Link href={c.href} className="btn btn-primary">{c.action} <ArrowRight size={18} aria-hidden /></Link>}
            {minutes > 0 && <span className="text-sm text-[#b9c0ee]">About {minutes} min</span>}
          </div>
          {!map && <Link href="/try" className="mt-4 inline-flex min-h-11 w-fit items-center gap-2 text-sm font-semibold text-[#c9cff5] underline-offset-4 hover:underline">See how it works on a sample first <ArrowRight size={16} aria-hidden /></Link>}
        </div>
        {!map && <div className={start ? "px-4 pb-4 sm:px-6 sm:pb-6 lg:py-6 lg:pl-0" : "hero-stack max-lg:hidden"}>{start ? <FirstNotes /> : <StackObject still={pose(STILL, 40)} />}</div>}
        {map && (
          <div className="sky-fade min-w-0 [--fade:7%]"><Map3D nodes={map.graph.nodes} links={map.graph.links} mastery={map.mastery} selectedId={focus} height="clamp(330px, 46svh, 460px)"
            onSelect={(id) => router.push(`/app/map/${map.id}?node=${encodeURIComponent(id)}`)} label={`${map.title}, ${map.graph.nodes.length} concepts. Use the arrow keys to move between them and Enter to open one.`} /></div>
        )}
      </div>
      {map && counts && (
        <Link href={`/app/map/${map.id}`} className="group flex flex-wrap items-end gap-x-8 gap-y-3 border-t border-white/10 px-6 py-5 sm:px-10">
          <span className="min-w-0">
            <span className="block font-display text-lg font-semibold">{map.subjectName}</span>
            <span className="block text-sm text-[#b9c0ee]"><strong className="text-white">{counts.green} of {counts.total}</strong> concepts understood</span>
          </span>
          <Ticks states={orderedStates(map.graph, map.mastery)} label={map.title} height={30} className="min-w-40 flex-1" />
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold underline-offset-4 group-hover:underline">Open the map <ArrowRight size={16} aria-hidden /></span>
        </Link>
      )}
    </section>
  );
}
