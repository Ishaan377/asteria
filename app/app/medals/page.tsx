import type { Metadata } from "next";
import { Cabinet } from "@/components/awards/Cabinet";
import { requireUser } from "@/lib/auth";
import { loadSubjects } from "@/lib/db/subjects";
import type { Mastery } from "@/lib/graph/types";
import { milestones } from "@/lib/milestones";
import { notebook } from "@/lib/notebook";
import { createServerSupabase } from "@/lib/supabase/server";
import { readScopes, scopeIds } from "@/lib/testmap";

export const metadata: Metadata = { title: "Medals" };

export default async function MedalsPage() {
  const user = await requireUser("/app/medals");
  const supabase = await createServerSupabase();
  const [subjects, { data: memories }, { data: events }, { data: profile }] = await Promise.all([
    loadSubjects(),
    supabase.from("memories").select("kind, map_id, node_id, text, updated_at").in("kind", ["misconception", "session"]).order("updated_at", { ascending: false }).limit(500),
    supabase.from("events").select("id, subject_id"),
    supabase.from("profiles").select("settings").eq("id", user.id).maybeSingle(),
  ]);
  const rows = memories ?? [], scopes = readScopes(profile?.settings);
  const byMap = new Map(subjects.flatMap((s) => (s.mapId ? [[s.mapId, s]] as const : [])));
  const pages = notebook(rows.filter((r) => r.kind === "session"));
  const won = milestones({
    pages: pages.length,
    mixedUp: rows.filter((r) => r.kind === "misconception").map((r) => byMap.get(r.map_id)?.mastery[r.node_id]),
    sessions: rows.filter((r) => r.kind === "session").map((r) => r.text as string),
    tests: (events ?? []).flatMap((e): Mastery[][] => {
      const s = subjects.find((x) => x.id === e.subject_id);
      return s && scopes[e.id] ? [scopeIds(scopes[e.id], s).map((id) => s.mastery[id] ?? "untested")] : [];
    }),
    reviewStep: Math.max(0, ...subjects.map((s) => s.reviewStep)),
  });
  return <Cabinet subjects={subjects} won={won} base="/app/subjects/" pages={pages} teach="/app" />;
}
