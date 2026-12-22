"use client";

import { useState } from "react";
import { Map3D } from "@/components/map/Map3D";
import { demoGraph, demoMastery } from "@/lib/demo/calculus";
import { denseGraph, denseMastery } from "@/lib/dev/dense";

export function SkyLab({ graph, system, active, path, full, height }: { graph: string; system: string | null; active: string | null; path: string[] | null; full: boolean; height: number | null }) {
  const g = graph === "dense" ? denseGraph : demoGraph;
  const [open, setOpen] = useState(system);
  return (
    <main id="main" className="min-h-dvh bg-paper">
      <Map3D nodes={g.nodes} links={g.links} mastery={graph === "dense" ? denseMastery : demoMastery} systemId={open} selectedId={active} highlight={path} onSelect={setOpen} dragMode={full ? "pan" : undefined} height={height ?? "100dvh"} />
      {open && <button className="sky-btn fixed left-3 top-3" onClick={() => setOpen(null)}>Back</button>}
    </main>
  );
}
