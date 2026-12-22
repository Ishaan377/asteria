import { notFound } from "next/navigation";
import { MapView } from "@/components/map/MapView";
import { demoGraph, demoMastery } from "@/lib/demo/calculus";
import { denseGraph, denseMastery } from "@/lib/dev/dense";

/**
 * Development-only preview of the map screen with sample data (no database needed).
 * ?graph=dense for 34 concepts with one linked to nothing · ?node=slope opens a star · ?plain hides the before/after banner
 */
export default async function DevMap({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const q = await searchParams;
  const dense = q.graph === "dense", plain = q.plain !== undefined || dense;
  return (
    <main id="main" className="min-h-dvh bg-paper p-4 sm:p-6">
      <MapView
        mapId="demo" graph={dense ? denseGraph : demoGraph} mastery={dense ? denseMastery : demoMastery} isNew={q.new !== undefined}
        root={plain ? null : "fractions"} target={plain ? null : "chain-rule"} node={q.node ?? null}
      />
    </main>
  );
}
