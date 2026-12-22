"use client";

import { demoGraph } from "@/lib/demo/calculus";
import { TRY_BASE } from "@/lib/flow";
import { masteryCounts } from "@/lib/focus";
import { medalFor, nextMedal } from "@/lib/medals";
import { orderedStates } from "@/lib/states";
import { Medal } from "@/components/awards/Medal";
import { MapView } from "@/components/map/MapView";
import { Arrived } from "@/components/travel/Arrived";
import { useSample } from "./SampleProvider";

/** The full map, coloured only by what this visitor has answered. */
export function SampleMap({ root, target, node }: { root: string | null; target: string | null; node: string | null }) {
  const { session, ready } = useSample();
  const counts = masteryCounts(demoGraph, session.mastery);
  const next = nextMedal(medalFor(counts.green, counts.total));
  return (
    <div className="mx-auto max-w-[1360px] px-4 pt-5 sm:px-6 lg:px-8">
      <header className="mb-4 flex items-center gap-4">
        <Medal states={orderedStates(demoGraph, session.mastery)} icon="calculator" color="#3d8bd4" size={76} name="medal-calculus" />
        <div className="min-w-0 flex-1">
          <h1 className="text-[clamp(26px,3.4vw,40px)] font-bold">Differential calculus</h1>
          <p className="mt-1 text-ink-2"><strong className="text-ink">{counts.green} of {counts.total}</strong> concepts understood{next && <span className="text-muted">. {next}</span>}</p>
        </div>
      </header>
      {ready && (
        <>
          <Arrived at={`map:${root}`} />
          <MapView mapId="sample" graph={demoGraph} mastery={session.mastery} root={root} target={target} node={node} base={TRY_BASE} />
        </>
      )}
    </div>
  );
}
