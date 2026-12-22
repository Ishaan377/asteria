"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Orbit } from "lucide-react";
import { Map3D } from "@/components/map/Map3D";
import { StarGlyph } from "@/components/map/StarGlyph";
import { copyFor } from "@/components/dashboard/NextMoveHero";
import { nextMove } from "@/lib/focus";
import { play } from "@/lib/sound";
import type { Graph, Mastery } from "@/lib/graph/types";

/**
 * The subject's map, first on the page: the live constellation with one way in, and one line under it saying what
 * to study next and why. The line sits below the sky, so it never covers a star.
 */
export function SubjectMap({ mapId, title, graph, mastery }: { mapId: string; title: string; graph: Graph; mastery: Record<string, Mastery> }) {
  const router = useRouter();
  const move = nextMove(graph, mastery);
  const name = (id: string) => graph.nodes.find((n) => n.id === id)?.name ?? id;
  const c = copyFor(move, name, mapId);
  const focus = "nodeId" in move ? move.nodeId : null;
  const mapHref = `/app/map/${mapId}`;
  // When everything is understood the next step *is* the map, so there is only one button for it.
  const same = c.href === mapHref;

  return (
    <section aria-labelledby="map-h" className="mt-4 overflow-hidden rounded-[26px] bg-card ring-1 ring-line">
      <h2 id="map-h" className="sr-only">{title}: concept map</h2>
      <div data-sky-frame className="relative isolate bg-night [--sky-h:clamp(300px,calc(100svh-462px),760px)] sm:[--sky-h:clamp(380px,calc(100svh-326px),820px)]">
        <Map3D
          nodes={graph.nodes} links={graph.links} mastery={mastery} selectedId={focus} height="var(--sky-h)"
          onSelect={(id) => {
            play("select");
            router.push(`${mapHref}?node=${encodeURIComponent(id)}`);
          }}
          label={`${title}, ${graph.nodes.length} concepts. Use the arrow keys to move between them and Enter to open one on the full map.`}
        />
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3 px-5 py-4 sm:px-6">
        <div className="min-w-0 flex-1 basis-64">
          <p className="flex flex-wrap items-center gap-x-2 text-lg leading-tight">
            {focus && <StarGlyph state={mastery[focus] ?? "untested"} />}
            <strong className="font-display text-xl font-bold [overflow-wrap:anywhere]">{c.title}</strong>
          </p>
          <p className="mt-1 text-sm text-ink-2">{c.line}</p>
        </div>
        <div className="flex flex-wrap gap-2 max-sm:w-full max-sm:[&>*]:flex-auto [&>*]:whitespace-nowrap">
          {!same && <Link href={mapHref} className="btn btn-soft max-sm:px-3"><Orbit size={18} aria-hidden /> Open map</Link>}
          <Link href={c.href} className="btn btn-primary max-sm:px-3">{c.action} <ArrowRight size={18} aria-hidden /></Link>
        </div>
      </div>
    </section>
  );
}
