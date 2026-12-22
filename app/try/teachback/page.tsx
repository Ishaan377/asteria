import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SampleStep } from "@/components/try/SampleStep";
import { sampleNode, type Params } from "@/lib/demo/params";

export const metadata: Metadata = { title: "Teach-Back (sample)" };

export default async function Page({ searchParams }: { searchParams: Params }) {
  const sp = await searchParams, node = sampleNode(sp.node);
  if (!node) redirect("/try");
  return <SampleStep feature="teachback" node={node} target={sampleNode(sp.target)} />;
}
