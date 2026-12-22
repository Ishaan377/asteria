import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SamplePicker } from "@/components/try/SamplePicker";
import { sampleNode, type Params } from "@/lib/demo/params";

export const metadata: Metadata = { title: "Try a live diagnosis", description: "Find the root cause behind a calculus topic you're stuck on. No account, no upload." };

/** `?topic=slope` goes straight to that concept: the landing page's worked example links here with it. */
export default async function TryPage({ searchParams }: { searchParams: Params }) {
  const topic = sampleNode((await searchParams).topic);
  if (topic) redirect(`/try/rootcause?node=${topic}`);
  return <SamplePicker />;
}
