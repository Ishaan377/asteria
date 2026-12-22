import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { loadLearning } from "@/lib/db/learning";
import { RootCauseRunner } from "@/components/learn/RootCauseRunner";
import { LearnHeader } from "@/components/learn/LearnHeader";
import { StudyProvider } from "@/components/travel/StudyProvider";
import { Arrived } from "@/components/travel/Arrived";

export const metadata: Metadata = { title: "Root Cause" };

export default async function RootCausePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ node?: string; step?: string; fixed?: string }> }) {
  const { id } = await params;
  const { node, step, fixed } = await searchParams;
  await requireUser(`/app/map/${id}/rootcause`);
  const data = await loadLearning(id);
  if (!data) notFound();
  const graph = { nodes: data.map.nodes, links: data.map.links }, name = data.map.nodes.find((n) => n.id === node)?.name;
  // Only what the answers already showed counts as fixed, whatever the address says.
  const retest = step === "retest" && name ? { fixed: fixed && data.mastery[fixed] === "green" ? fixed : null } : undefined;
  return (
    <StudyProvider mapId={id} graph={graph} mastery={data.mastery} current={node ?? null} subject={data.subject}>
      <Arrived at={`rootcause:${node}:${step}`} />
      <LearnHeader mapId={id} mapTitle={data.map.title} title={!name ? "What's holding you back?" : retest ? `Back to ${name}` : `Why ${name} isn't clicking`} step={retest ? "retest" : "rootcause"} />
      <div className="learn-x squared pt-8 pb-12">
      <RootCauseRunner mapId={id} subjectId={data.map.subject_id} graph={graph} mastery={data.mastery} recentGreen={data.recentGreen} initialTarget={node ?? null} retest={retest} />
      </div>
    </StudyProvider>
  );
}
