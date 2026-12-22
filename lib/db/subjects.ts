import "server-only";
import { createServerSupabase } from "@/lib/supabase/server";
import type { Mastery, MapLink, MapNode } from "@/lib/graph/types";
import { orderedStates } from "@/lib/states";

export type SubjectProgress = {
  id: string; name: string; color: string; icon: string;
  /** One state per concept on the subject's newest map, foundations first. Null without a map. */
  states: Mastery[] | null;
  mapId: string | null; nodes: MapNode[]; links: MapLink[]; mastery: Record<string, Mastery>; reviewStep: number;
};

/** Every subject of the signed-in student with what they have proven so far. Only each subject's newest map counts. */
export async function loadSubjects(): Promise<SubjectProgress[]> {
  const supabase = await createServerSupabase();
  const { data: subjects } = await supabase.from("subjects").select("id, name, color, icon, maps(id, created_at)").order("created_at", { ascending: true });
  const list = (subjects ?? []).map((s) => ({ ...s, map: [...s.maps].sort((a, b) => b.created_at.localeCompare(a.created_at))[0]?.id as string | undefined }));
  const ids = list.flatMap((s) => (s.map ? [s.map] : []));
  const { data: maps } = ids.length ? await supabase.from("maps").select("id, nodes, links, mastery(node_id, state, review_step)").in("id", ids) : { data: [] };
  type Row = { id: string; nodes: MapNode[]; links: MapLink[]; mastery: { node_id: string; state: Mastery; review_step: number | null }[] };
  const byId = new Map(((maps ?? []) as Row[]).map((m) => [m.id, m]));
  return list.map((s) => {
    const m = s.map ? byId.get(s.map) : undefined;
    const mastery = Object.fromEntries((m?.mastery ?? []).map((r) => [r.node_id, r.state]));
    return {
      id: s.id, name: s.name, color: s.color, icon: s.icon, mapId: m?.id ?? null, nodes: m?.nodes ?? [], links: m?.links ?? [], mastery,
      states: m ? orderedStates({ nodes: m.nodes, links: m.links }, mastery) : null,
      reviewStep: Math.max(0, ...(m?.mastery ?? []).filter((r) => r.state === "green").map((r) => r.review_step ?? 0)),
    };
  });
}
