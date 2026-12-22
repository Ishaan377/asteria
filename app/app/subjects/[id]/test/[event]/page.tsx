import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { saveTestScope } from "@/app/app/planner/actions";
import { TestPlanner } from "@/components/tests/TestPlanner";
import { requireUser } from "@/lib/auth";
import type { EventRow, MapRow } from "@/lib/db/types";
import type { Mastery } from "@/lib/graph/types";
import { createServerSupabase } from "@/lib/supabase/server";
import { readScopes } from "@/lib/testmap";

export const metadata: Metadata = { title: "Test map" };

export default async function TestPage({ params }: { params: Promise<{ id: string; event: string }> }) {
  const { id, event } = await params;
  const user = await requireUser(`/app/subjects/${id}/test/${event}`);
  const supabase = await createServerSupabase();
  const [{ data: subject }, { data: test }, { data: maps }, { data: profile }] = await Promise.all([
    supabase.from("subjects").select("id, name").eq("id", id).maybeSingle(),
    supabase.from("events").select("id, subject_id, kind, title, starts_at").eq("id", event).eq("subject_id", id).maybeSingle(),
    supabase.from("maps").select("id, subject_id, title, nodes, links, created_at").eq("subject_id", id).order("created_at", { ascending: false }).limit(1),
    supabase.from("profiles").select("settings").eq("id", user.id).maybeSingle(),
  ]);
  if (!subject || !test) notFound();
  const map = maps?.[0] as MapRow | undefined;
  if (!map) redirect(`/app/subjects/${id}#notes`);
  const { data: rows } = await supabase.from("mastery").select("node_id, state").eq("map_id", map.id);
  const mastery = Object.fromEntries((rows ?? []).map((r) => [r.node_id, r.state as Mastery]));
  const row = test as EventRow;
  return (
    <div className="px-4 pb-12 pt-3 sm:px-6 lg:px-8 lg:pt-6">
      <Link href={`/app/subjects/${id}`} className="mb-3 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink"><ArrowLeft size={16} aria-hidden /> {subject.name}</Link>
      <TestPlanner
        mapId={map.id} graph={{ nodes: map.nodes, links: map.links }} mastery={mastery} name={row.title} when={row.starts_at} saved={readScopes(profile?.settings)[row.id]}
        onSave={saveTestScope.bind(null, row.id, id)} example={map.nodes.slice(-2).map((n) => n.name).join(", ")}
      />
    </div>
  );
}
