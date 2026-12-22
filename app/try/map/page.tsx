import type { Metadata } from "next";
import { SampleMap } from "@/components/try/SampleMap";
import { sampleNode, type Params } from "@/lib/demo/params";

export const metadata: Metadata = { title: "Concept map (sample)" };

export default async function Page({ searchParams }: { searchParams: Params }) {
  const sp = await searchParams;
  return <SampleMap root={sampleNode(sp.root)} target={sampleNode(sp.target)} node={sampleNode(sp.node)} />;
}
