import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { createServerSupabase } from "@/lib/supabase/server";
import { loadMap } from "@/lib/db/maps";
import { BackupChoice } from "@/components/ui/BackupChoice";
import { MapView } from "@/components/map/MapView";

export const metadata: Metadata = { title: "Concept map" };

export default async function MapPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ new?: string; root?: string; target?: string; node?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  await requireUser(`/app/map/${id}`);
  const loaded = await loadMap(id);
  if (!loaded) notFound();
  const { map, mastery } = loaded;

  const supabase = await createServerSupabase();
  const { data: subject } = await supabase.from("subjects").select("id, name").eq("id", map.subject_id).maybeSingle();

  return (
    <div className="px-4 sm:px-6 lg:px-8 pt-6 pb-12">
      <Link href={`/app/subjects/${map.subject_id}`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted min-h-11">
        <ArrowLeft size={16} aria-hidden /> {subject?.name ?? "Subject"}
      </Link>
      <h1 className="text-[clamp(28px,4vw,44px)] font-bold">{map.title}</h1>
      <p className="text-muted mb-5">{map.nodes.length} concepts, built from your notes</p>
      {map.title.startsWith("Starter map · ") && <p role="status" className="card p-4 mb-3">
        This one was made without AI, from the headings in your notes, so its links are a rough guess. <Link href={`/app/subjects/${map.subject_id}#notes`} className="font-semibold text-indigo underline underline-offset-2">Rebuild it with AI</Link> when you can.
      </p>}
      <div className="mb-3 empty:hidden"><BackupChoice /></div>
      <MapView
        mapId={map.id}
        graph={{ nodes: map.nodes, links: map.links }}
        mastery={mastery}
        isNew={sp.new === "1"}
        root={sp.root ?? null}
        target={sp.target ?? null}
        node={sp.node ?? null}
      />
    </div>
  );
}
