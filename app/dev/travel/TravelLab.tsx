"use client";

import { demoGraph, demoMastery } from "@/lib/demo/calculus";
import { denseGraph, denseMastery } from "@/lib/dev/dense";
import { travelRoute } from "@/lib/graph/route";
import { SoundToggle } from "@/components/ui/SoundToggle";
import { Arrived } from "@/components/travel/Arrived";
import { StudyProvider } from "@/components/travel/StudyProvider";
import { TravelLink } from "@/components/travel/TravelLink";

const TRIPS: Record<string, [from: string, to: string, label: string][]> = {
  demo: [
    ["slope", "fractions", "One link back"], ["fractions", "slope", "One link up"], ["related-rates", "fractions", "Long way back"], ["fractions", "related-rates", "Long way up"],
    ["slope", "slope", "Same concept"], ["slope", "composition", "No route"],
  ],
  dense: [["satellites", "trig", "Long way back"], ["trig", "satellites", "Long way up"], ["vectors", "history", "No route"]],
};

export function TravelLab({ at, which, slow }: { at: string; which: string; slow: number }) {
  const dense = which === "dense", graph = dense ? denseGraph : demoGraph, mastery = dense ? denseMastery : demoMastery;
  const name = (id: string) => graph.nodes.find((n) => n.id === id)?.name ?? `missing: ${id}`;
  const href = (to: string, wait = 0) => `/dev/travel?at=${to}&graph=${which}${wait ? `&slow=${wait}` : ""}`;
  return (
    <StudyProvider mapId="demo" graph={graph} mastery={mastery} current={at}>
      <Arrived at={at} />
      <main id="main" className="grid min-h-dvh content-start gap-5 bg-paper p-6">
        <h1 className="text-4xl font-bold">At {name(at)}</h1>
        <p className="text-muted">{slow ? `This page took ${slow} ms to answer.` : "This page answered at once."}</p>
        <SoundToggle className="tool-icon" />
        <ul className="grid max-w-3xl gap-2">
          {(TRIPS[which] ?? TRIPS.demo).filter(([from]) => from === at).concat([[at, at, "Same concept, new address"]]).map(([from, to, label]) => (
            <li key={`${to}${label}`} className="flex flex-wrap items-center gap-2">
              <span className="min-w-52 font-bold">{label}: {name(to)}</span>
              {[0, 1200, 5000].map((wait) => (
                <TravelLink key={wait} href={href(to, wait) + (from === to ? "&again=1" : "")} to={to} why="Another activity" className="btn btn-soft btn-sm" data-trip={`${to}-${wait}`}>{wait ? `${wait} ms` : "Fast"}</TravelLink>
              ))}
            </li>
          ))}
        </ul>
        <ul className="flex flex-wrap gap-2">{graph.nodes.map((n) => <li key={n.id}><a className="chip min-h-11 px-3" href={href(n.id)}>{n.name} · {travelRoute(graph, at, n.id).kind}</a></li>)}</ul>
      </main>
    </StudyProvider>
  );
}
