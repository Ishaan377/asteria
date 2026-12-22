"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, ChevronDown, Pencil } from "lucide-react";
import { Countdown } from "@/components/planner/Countdown";
import { Map3D } from "@/components/map/Map3D";
import { StarGlyph } from "@/components/map/StarGlyph";
import { Ticks } from "@/components/ui/Ticks";
import { appBase, stepHref, type FlowStep, type MapBase } from "@/lib/flow";
import { nextMove } from "@/lib/focus";
import type { Graph, Mastery } from "@/lib/graph/types";
import { MASTERY_LABEL } from "@/lib/mastery";
import { play } from "@/lib/sound";
import { readiness, readPortions, scopeIds, testMap, type TestScope } from "@/lib/testmap";

/**
 * One test, one small map. The student types what's on it and the matching stars light up as they type; then the
 * rest of the course falls away, leaving the topics and only what they rest on.
 */
export function TestPlanner({ mapId, graph, mastery, name, title = name, when, saved, onSave, base = appBase(mapId), example }: {
  mapId: string; graph: Graph; mastery: Record<string, Mastery>;
  /** The test's own name, and its date when it has one. */
  name: string; /** The same name as a heading, when it reads differently mid-sentence. */ title?: string; when?: string; saved?: TestScope;
  onSave: (scope: TestScope) => Promise<{ error?: string }>;
  base?: MapBase; example: string;
}) {
  const router = useRouter();
  const [scope, setScope] = useState(saved);
  const [editing, setEditing] = useState(!scopeIds(saved, graph).length);
  const [text, setText] = useState(saved?.text ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const read = useMemo(() => readPortions(text, graph), [text, graph]);
  const ids = useMemo(() => (editing ? read.ids : scopeIds(scope, graph)), [editing, read, scope, graph]);
  const small = useMemo(() => testMap(graph, ids), [graph, ids]);
  const nameOf = (id: string) => graph.nodes.find((n) => n.id === id)?.name ?? id;
  const { ready, total } = readiness(small.topics, mastery);
  const states = small.topics.map((id) => mastery[id] ?? "untested");
  const move = nextMove(small.graph, mastery);
  const step: FlowStep | null = move.kind === "lesson" ? { feature: "lesson", nodeId: move.nodeId } : move.kind === "teachback" ? { feature: "teachback", nodeId: move.nodeId } : move.kind === "diagnose" ? { feature: "rootcause", nodeId: move.nodeId } : null;
  const why = !step ? "" : move.kind === "lesson" ? "Your answers showed a gap here." : move.kind === "teachback" ? "You got it right, but with some doubt." : "It rests on the most, so it tells you the most.";
  const under = small.under.filter((id) => mastery[id] !== "green");

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (!read.ids.length) return setError("None of that is on your map yet. Try a concept's name, or a page range like pages 4 to 9.");
    const next = { text: text.trim(), ids: read.ids };
    start(async () => {
      const r = await onSave(next);
      if (r.error) return setError(r.error);
      setError(null);
      setScope(next);
      setEditing(false);
      play("enter");
    });
  }
  const row = (id: string) => {
    const s = mastery[id] ?? "untested";
    return (
      <li key={id}>
        <Link href={`${base.map}?node=${encodeURIComponent(id)}`} className="flex min-h-11 items-center gap-3 rounded-xl px-3 hover:bg-paper-2">
          <StarGlyph state={s} /> <span className="min-w-0 flex-1 font-semibold">{nameOf(id)}</span> <span className="text-sm text-muted">{MASTERY_LABEL[s]}</span>
        </Link>
      </li>
    );
  };

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-8">
      <div className="min-w-0">
        <h1 className="text-[clamp(30px,3.6vw,46px)] font-bold [overflow-wrap:anywhere]">{editing ? `What's on ${name}?` : title}</h1>
        {when && <p className="mt-2 font-display text-lg font-semibold text-indigo"><Countdown iso={when} /></p>}

        {editing ? (
          <form onSubmit={save} className="mt-5 grid gap-3">
            <label htmlFor="portions" className="text-ink-2">Type it the way your teacher wrote it. Topics, a page range, or both.</label>
            <textarea id="portions" className="field min-h-36 text-lg" maxLength={600} placeholder={example} value={text} onChange={(e) => { setText(e.target.value); setError(null); }} aria-describedby="portions-read" />
            <div id="portions-read" aria-live="polite" className="min-h-6 text-sm">
              {read.ids.length > 0 && <p className="font-semibold text-good">Found {read.ids.length} {read.ids.length === 1 ? "topic" : "topics"}: <span className="font-normal text-ink-2">{read.ids.map(nameOf).join(", ")}</span></p>}
              {text.trim() && read.missing.length > 0 && <p className="mt-1 text-ink-2">Not on your map: {read.missing.join(", ")}. Add notes on {read.missing.length === 1 ? "it" : "them"} to study {read.missing.length === 1 ? "it" : "them"} here.</p>}
            </div>
            {error && <p role="alert" className="font-semibold text-bad">{error}</p>}
            <div className="flex flex-wrap gap-2">
              <button className="btn btn-primary" disabled={pending || !text.trim()}>{pending ? "Saving…" : "Make my test map"}</button>
              {scope && <button type="button" className="btn btn-ghost" onClick={() => { setText(scope.text); setEditing(false); }}>Cancel</button>}
            </div>
          </form>
        ) : (
          <>
            <div className="mt-6">
              <Ticks states={states} label="Topics on this test" height={40} className="max-w-72 [&>span]:max-w-2.5" />
              <p className="mt-3 text-lg"><strong>{ready} of {total}</strong> {total === 1 ? "topic" : "topics"} ready</p>
            </div>
            <div className="mt-6 rounded-[22px] bg-card p-5 ring-1 ring-line">
              {step ? (
                <>
                  <h2 className="text-xl font-bold">{move.kind === "lesson" ? "Start with" : move.kind === "teachback" ? "Explain" : "Check"} {nameOf(step.nodeId)}</h2>
                  <p className="mt-1 text-ink-2">{why}</p>
                  <Link href={stepHref(mapId, step, null, base)} className="btn btn-primary mt-4">{move.kind === "lesson" ? "Start the lesson" : move.kind === "teachback" ? "Explain it back" : "Start the check"} <ArrowRight size={18} aria-hidden /></Link>
                </>
              ) : (
                <>
                  <h2 className="text-xl font-bold">You&apos;re ready for this one</h2>
                  <p className="mt-1 text-ink-2">Every topic on it, and everything underneath, is understood.</p>
                </>
              )}
            </div>
            <h2 className="mt-7 px-3 text-lg font-bold">On the test</h2>
            <ul className="mt-1">{small.topics.map(row)}</ul>
            {under.length > 0 && (
              <details className="group mt-3">
                <summary className="flex min-h-11 cursor-pointer items-center list-none justify-between rounded-xl px-3 font-semibold text-ink-2 hover:bg-paper-2 [&::-webkit-details-marker]:hidden">{under.length} more underneath, not proven yet <ChevronDown size={18} className="transition-transform duration-200 group-open:rotate-180" aria-hidden /></summary>
                <ul>{under.map(row)}</ul>
              </details>
            )}
            <button className="btn btn-ghost btn-sm mt-4" onClick={() => { setText(scope?.text ?? ""); setEditing(true); }}><Pencil size={16} aria-hidden /> Change what&apos;s on it</button>
          </>
        )}
      </div>

      <div className="min-w-0 overflow-hidden rounded-[26px] bg-night lg:sticky lg:top-6">
        <Map3D
          nodes={editing ? graph.nodes : small.graph.nodes} links={editing ? graph.links : small.graph.links} mastery={mastery} height="clamp(340px, 68svh, 640px)"
          highlight={editing ? (ids.length ? small.graph.nodes.map((n) => n.id) : null) : null} selectedId={editing ? null : step?.nodeId ?? null}
          onSelect={(id) => {
            play("select");
            router.push(`${base.map}?node=${encodeURIComponent(id)}`);
          }}
          label={editing ? "Your whole map. The topics you type light up." : `Map for ${name}: ${small.topics.length} topics and what they rest on.`}
        />
      </div>
    </div>
  );
}
