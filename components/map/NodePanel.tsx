"use client";

import { useEffect, useRef } from "react";
import { ArrowRight, BookOpen, ChevronDown, ChevronRight, Megaphone, Search, ShieldAlert, X, type LucideIcon } from "lucide-react";
import type { Graph, Mastery } from "@/lib/graph/types";
import { starSystem } from "@/lib/graph/system";
import { appBase, bestStep, STEP_LABEL, type MapBase, type StudyFeature } from "@/lib/flow";
import { TravelLink } from "@/components/travel/TravelLink";
import { MASTERY_LABEL } from "@/lib/mastery";
import { StarGlyph } from "./StarGlyph";

const WAYS: Record<StudyFeature, { label: string; why: string; icon: LucideIcon }> = {
  lesson: { label: "Start the lesson", why: "There's a gap here. A short lesson comes first.", icon: BookOpen },
  teachback: { label: "Explain it back", why: "You got it right, but weren't sure. Saying it in your own words settles it.", icon: Megaphone },
  flaw: { label: "Find the flaw", why: "You've proven this one. Can you catch someone else's mistake?", icon: ShieldAlert },
  rootcause: { label: "Find out why I'm stuck", why: "Not tested yet. A few questions show what's missing underneath.", icon: Search },
};

/**
 * One concept in words: its state, what the notes say, what to do next, and the same two groups the close view
 * shows in orbit. This list stays put while the planets move, so nothing depends on catching one.
 */
export function NodePanel({ mapId, graph, nodeId, mastery, note, base = appBase(mapId), takeFocus = false, className = "", onSelect, onClose }: {
  mapId: string; graph: Graph; nodeId: string; mastery: Record<string, Mastery>; note?: string | null; base?: MapBase;
  /** The concept was chosen from outside the map (search, the list, this panel): move focus to its heading. */
  takeFocus?: boolean;
  className?: string;
  onSelect: (id: string) => void; onClose: () => void;
}) {
  const node = graph.nodes.find((n) => n.id === nodeId);
  const head = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (takeFocus) head.current?.focus({ preventScroll: true });
  }, [takeFocus]);
  if (!node) return null;
  const m = mastery[node.id] ?? "untested";
  const { prerequisites, dependents } = starSystem(graph, node.id);
  const q = `?node=${encodeURIComponent(node.id)}`;
  // One step is recommended; the rest stay one tap away.
  const best = bestStep(m), rest = (Object.keys(WAYS) as StudyFeature[]).filter((f) => f !== best);

  return (
    <aside className={`grid content-start gap-4 rounded-[20px] bg-card p-5 ${className}`} aria-labelledby="node-h">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          {/* Focused from code so a screen reader starts here; it is not a control, so it shows no ring. */}
          <h2 id="node-h" ref={head} tabIndex={-1} className="text-[1.7rem] font-bold focus-visible:outline-none [overflow-wrap:anywhere]">{node.name}</h2>
          <p className="mt-1.5 flex items-center gap-1.5 text-sm font-semibold text-ink-2"><StarGlyph state={m} dotted={!node.fromNotes} /> {MASTERY_LABEL[m]}</p>
        </div>
        <button className="-mr-2 -mt-1 grid size-11 place-items-center rounded-full hover:bg-paper-2" onClick={onClose} aria-label="Close concept"><X size={20} aria-hidden /></button>
      </div>
      {note && <p className="rounded-xl bg-paper-2 p-3 text-sm font-semibold">{note}</p>}
      <div className="grid gap-1">
        <p>{node.summary}</p>
        <p className="text-sm text-muted">
          {node.fromNotes && node.pages.length ? `From your notes, p. ${node.pages.join(", ")}` : "Not explained in your notes: your notes assume you already know this."}
        </p>
      </div>

      <div>
        <TravelLink to={node.id} why={STEP_LABEL[best]} href={`${base.steps}/${best}${q}`} className="btn btn-primary w-full">{WAYS[best].label} <ArrowRight size={18} aria-hidden /></TravelLink>
        <p className="mt-2 text-sm text-ink-2">{WAYS[best].why}</p>
        <details className="group mt-1">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 text-sm font-semibold text-ink-2 [&::-webkit-details-marker]:hidden">Other ways to study it <ChevronDown size={17} className="transition-transform duration-200 group-open:rotate-180" aria-hidden /></summary>
          <ul className="-mx-2">
            {rest.map((f) => {
              const Icon = WAYS[f].icon;
              return <li key={f}><TravelLink to={node.id} why={STEP_LABEL[f]} href={`${base.steps}/${f}${q}`} className="flex min-h-11 items-center gap-2.5 rounded-xl px-2 font-semibold hover:bg-paper-2"><Icon size={18} className="text-indigo" aria-hidden /> {WAYS[f].label}</TravelLink></li>;
            })}
          </ul>
        </details>
      </div>

      <Group title="Prerequisites" ids={prerequisites} empty="Nothing on this map comes before it." graph={graph} mastery={mastery} onSelect={onSelect} />
      <Group title="Builds on this" ids={dependents} empty="Nothing on this map builds on it yet." graph={graph} mastery={mastery} onSelect={onSelect} />
    </aside>
  );
}

function Group({ title, ids, empty, graph, mastery, onSelect }: { title: string; ids: string[]; empty: string; graph: Graph; mastery: Record<string, Mastery>; onSelect: (id: string) => void }) {
  return (
    <section aria-label={title} className="border-t border-line pt-3">
      <h3 className="text-sm font-bold text-ink-2">{title}</h3>
      {ids.length ? (
        <ul className="-mx-2 mt-1">
          {ids.map((id) => {
            const n = graph.nodes.find((x) => x.id === id)!, m = mastery[id] ?? "untested";
            return (
              <li key={id}>
                <button className="flex min-h-11 w-full items-center gap-2.5 rounded-xl px-2 py-1.5 text-left hover:bg-paper-2" onClick={() => onSelect(id)}>
                  <StarGlyph state={m} dotted={!n.fromNotes} />
                  <span className="min-w-0 flex-1 font-semibold leading-tight [overflow-wrap:anywhere]">{n.name}</span>
                  <span className="shrink-0 text-sm text-muted">{MASTERY_LABEL[m]}</span>
                  <ChevronRight size={16} className="shrink-0 text-muted" aria-hidden />
                </button>
              </li>
            );
          })}
        </ul>
      ) : <p className="mt-1 text-sm text-muted">{empty}</p>}
    </section>
  );
}
