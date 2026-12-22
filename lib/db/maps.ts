import "server-only";
import { createServerSupabase } from "@/lib/supabase/server";
import type { Mastery } from "@/lib/graph/types";
import type { MapRow } from "./types";

export type MapSubject = { name: string; icon: string; color: string };

/** A map (only the signed-in user's own, via RLS) with its mastery states and the subject it belongs to. */
export async function loadMap(id: string): Promise<{ map: MapRow; mastery: Record<string, Mastery>; subject: MapSubject | null } | null> {
  const supabase = await createServerSupabase();
  const [{ data: map }, { data: rows }] = await Promise.all([
    supabase.from("maps").select("id, subject_id, title, nodes, links, created_at, subjects(name, icon, color)").eq("id", id).maybeSingle(),
    supabase.from("mastery").select("node_id, state").eq("map_id", id),
  ]);
  if (!map) return null;
  const { subjects, ...row } = map;
  const mastery: Record<string, Mastery> = Object.fromEntries((rows ?? []).map((r) => [r.node_id, r.state as Mastery]));
  return { map: row as MapRow, mastery, subject: subjects as unknown as MapSubject | null };
}
