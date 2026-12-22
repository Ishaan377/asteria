import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { loadMap } from "@/lib/db/maps";
import { MASTERY_LABEL } from "@/lib/mastery";
import { unlocks } from "@/lib/graph/unlock";
import { travelReason, travelRoute } from "@/lib/graph/route";
import { StudyProvider } from "@/components/travel/StudyProvider";
import { Arrived } from "@/components/travel/Arrived";
import { LearnHeader, type JourneyStep } from "./LearnHeader";

/** Server wrapper shared by the learning pages: checks access, loads the concept, renders the header. */
export async function LearnPage({
  mapId,
  nodeId,
  feature,
  target,
  children,
}: {
  mapId: string;
  nodeId: string | undefined;
  feature: Exclude<JourneyStep, "rootcause" | "retest">;
  /** The concept the student was originally stuck on, when it differs from this one. */
  target?: string | null;
  children: (ctx: { nodeName: string; nodeId: string; subjectId: string; targetName: string | null; opens: string[]; concepts: { id: string; name: string }[] }) => React.ReactNode;
}) {
  await requireUser(`/app/map/${mapId}/${feature}${nodeId ? `?node=${encodeURIComponent(nodeId)}` : ""}`);
  const loaded = await loadMap(mapId);
  if (!loaded) notFound();
  const node = loaded.map.nodes.find((n) => n.id === nodeId);
  if (!node) notFound();
  const m = loaded.mastery[node.id] ?? "untested";
  const graph = { nodes: loaded.map.nodes, links: loaded.map.links };
  const nameOf = (id: string) => loaded.map.nodes.find((n) => n.id === id)?.name ?? null;
  const targetName = target && target !== node.id ? nameOf(target) : null;
  const opens = unlocks(graph, node.id, loaded.mastery).map((id) => nameOf(id) ?? id);
  const why = targetName ? travelReason(travelRoute(graph, target, node.id), (id) => nameOf(id) ?? id) : null;
  return (
    <StudyProvider mapId={mapId} graph={graph} mastery={loaded.mastery} current={node.id} subject={loaded.subject}>
      <Arrived at={`${feature}:${node.id}`} />
      <LearnHeader
        mapId={mapId}
        mapTitle={loaded.map.title}
        title={node.name}
        status={<><span className="dot" style={{ background: `var(--m-${m})` }} aria-hidden /> {MASTERY_LABEL[m]}</>}
        step={feature}
        targetName={targetName}
        why={why}
      />
      <div className="learn-x squared pt-8 pb-12">
        {children({ nodeName: node.name, nodeId: node.id, subjectId: loaded.map.subject_id, targetName, opens, concepts: loaded.map.nodes.map((n) => ({ id: n.id, name: n.name })) })}
      </div>
    </StudyProvider>
  );
}
