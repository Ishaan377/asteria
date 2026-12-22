import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { createServerSupabase } from "@/lib/supabase/server";
import { isoDaysAgo, nextExams } from "@/lib/planner";
import type { EventRow, TodoRow, MapRow, MasteryRow } from "@/lib/db/types";
import type { Graph, Mastery } from "@/lib/graph/types";
import { GuestBanner } from "@/components/dashboard/GuestBanner";
import { HomeView } from "@/components/dashboard/HomeView";
import type { HeroMap } from "@/components/dashboard/NextMoveHero";
import { loadDueReviews } from "@/lib/db/reviews";
import { studyFocus } from "@/lib/focus";
import { orderedStates } from "@/lib/states";
import { readScopes, scopeIds } from "@/lib/testmap";

export const metadata: Metadata = { title: "Home" };

export default async function Dashboard() {
  const user = await requireUser("/app");
  const supabase = await createServerSupabase();
  const [{ data: subjects }, { data: events }, { data: todos }, due, { data: profile }] = await Promise.all([
    supabase.from("subjects").select("id, name, color, icon, maps(id, created_at)").order("created_at"),
    supabase.from("events").select("id, subject_id, kind, title, starts_at").gte("starts_at", isoDaysAgo(1)).order("starts_at").limit(20),
    supabase.from("todos").select("id, title, due_date, subject_id, topic_id, done, created_at").eq("done", false).order("due_date", { nullsFirst: false }).limit(8),
    loadDueReviews(),
    supabase.from("profiles").select("settings").eq("id", user.id).maybeSingle(),
  ]);
  const subs = subjects ?? [];
  const exams = nextExams((events ?? []) as EventRow[], new Date(), 3);
  const scopes = readScopes(profile?.settings);
  const ids = subs.flatMap((s) => [...s.maps].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 1).map((m) => m.id));
  const { data: current, error } = ids.length
    ? await supabase.from("maps").select("id, subject_id, title, nodes, links, mastery(node_id, state, review_due)").in("id", ids).order("created_at", { ascending: false })
    : { data: [], error: null };
  if (error) throw error;
  type Current = Pick<MapRow, "id" | "subject_id" | "title" | "nodes" | "links"> & {
    mastery: (Pick<MasteryRow, "node_id" | "state"> & { review_due: string | null })[];
  };
  const maps = (current ?? []) as Current[];
  const known = maps.map((m) => ({
    id: m.id, title: m.title, subjectId: m.subject_id, subjectName: subs.find((s) => s.id === m.subject_id)?.name ?? "",
    graph: { nodes: m.nodes, links: m.links } as Graph,
    mastery: Object.fromEntries(m.mastery.map((r) => [r.node_id, r.state])) as Record<string, Mastery>,
  }));
  const { map, move } = studyFocus<HeroMap>(known);
  const upcoming = maps.flatMap((m) => m.mastery.flatMap((r) => {
    const name = m.nodes.find((n) => n.id === r.node_id)?.name;
    return r.review_due && name ? [{ name, iso: r.review_due }] : [];
  })).sort((a, b) => Date.parse(a.iso) - Date.parse(b.iso))[0];

  const mapOf = (subject: string | null) => known.find((m) => m.subjectId === subject);

  return (
    <>
      {user.isGuest && <div className="px-4 pt-3 sm:px-6 lg:px-8"><GuestBanner /></div>}
      <HomeView
        map={map} move={move} due={due.map((r) => r.name)} upcoming={upcoming} todos={(todos ?? []) as TodoRow[]}
        subjects={subs.map((s) => {
          const m = mapOf(s.id);
          return { id: s.id, name: s.name, color: s.color, icon: s.icon, states: m ? orderedStates(m.graph, m.mastery) : null };
        })}
        tests={exams.map((e) => {
          const m = mapOf(e.subject_id), ids = m ? scopeIds(scopes[e.id], m.graph) : [];
          return { id: e.id, title: e.title, starts_at: e.starts_at, subject_id: e.subject_id, hasMap: Boolean(m), topics: m && ids.length ? ids.map((id) => m.mastery[id] ?? "untested") : null };
        })}
      />
    </>
  );
}
