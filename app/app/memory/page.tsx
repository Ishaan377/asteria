import type { Metadata } from "next";
import { Brain } from "lucide-react";
import { formatDay } from "@/lib/planner";
import { PageHeader } from "@/components/shell/AppShell";
import { requireUser } from "@/lib/auth";
import { createServerSupabase } from "@/lib/supabase/server";
import { ForgetAll, ForgetButton } from "@/components/memory/ForgetButton";
import type { MapNode } from "@/lib/graph/types";
import type { MemoryRow } from "@/lib/db/types";

export const metadata: Metadata = { title: "Memory" };

export default async function MemoryPage() {
  await requireUser("/app/memory");
  const supabase = await createServerSupabase();
  const [{ data }, { data: maps }] = await Promise.all([
    supabase.from("memories").select("id, kind, map_id, node_id, text, weight, created_at, updated_at").order("weight", { ascending: false }).order("updated_at", { ascending: false }).limit(200),
    supabase.from("maps").select("id, nodes"),
  ]);
  const rows = (data ?? []) as MemoryRow[];
  const names = new Map<string, string>();
  for (const m of maps ?? []) for (const n of m.nodes as MapNode[]) names.set(`${m.id}:${n.id}`, n.name);
  const concept = (r: MemoryRow) => (r.map_id && r.node_id ? names.get(`${r.map_id}:${r.node_id}`) : null);
  const mis = rows.filter((r) => r.kind === "misconception");
  const strengths = rows.filter((r) => r.kind === "strength");
  const sessions = rows.filter((r) => r.kind === "session").sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 20);

  return (
    <>
      <PageHeader title="Memory" sub="What Asteria has learned about how you think. It uses this to aim questions at your real mix-ups. You can delete any of it." />
      <div className="px-4 sm:px-6 lg:px-8 pb-12 grid gap-5 max-w-4xl">
        {rows.length === 0 ? (
          <div className="card p-8 grid place-items-center gap-3 text-center">
            <Brain size={32} aria-hidden />
            <p className="font-semibold">Nothing yet. Run a Root Cause diagnosis and Asteria will start remembering your mix-ups.</p>
          </div>
        ) : (
          <>
            <section className="card p-5" aria-labelledby="mis-h">
              <h2 id="mis-h" className="text-xl font-bold">Mix-ups to watch</h2>
              <p className="text-sm text-muted">Seen more than once means it&apos;s a pattern, not a slip.</p>
              <ul className="mt-3 divide-y divide-line">
                {mis.map((r) => {
                  const text = r.text.replace(/^\[[^\]]+\]\s*/, "");
                  return (
                    <li key={r.id} className="flex items-center gap-3 py-2">
                      <span className="dot" style={{ background: r.weight >= 2 ? "var(--m-gap)" : "var(--m-amber)" }} aria-hidden />
                      <span className="flex-1">{text}{concept(r) && <span className="block text-sm text-muted">{concept(r)}</span>}</span>
                      {r.weight >= 2 && <span className="chip">seen {r.weight}×</span>}
                      <ForgetButton id={r.id} label={text} />
                    </li>
                  );
                })}
                {!mis.length && <li className="py-2 text-muted">None recorded.</li>}
              </ul>
            </section>
            {strengths.length > 0 && (
              <section className="card p-5" aria-labelledby="str-h">
                <h2 id="str-h" className="text-xl font-bold">Solid ground</h2>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {strengths.map((r) => <li key={r.id} className="chip"><span className="dot bg-m-green" aria-hidden />{concept(r) ?? r.text}</li>)}
                </ul>
              </section>
            )}
            {sessions.length > 0 && (
              <section className="card p-5" aria-labelledby="ses-h">
                <h2 id="ses-h" className="text-xl font-bold">Recent sessions</h2>
                <ul className="mt-3 divide-y divide-line">
                  {sessions.map((r) => {
                    const [, day, what] = /^(\d{4}-\d{2}-\d{2}): ([\s\S]+)$/.exec(r.text) ?? [null, null, r.text];
                    return (
                      <li key={r.id} className="flex items-center gap-3 py-1.5">
                        <span className="min-w-0 flex-1">{what}</span>
                        {day && <span className="shrink-0 text-sm text-muted">{formatDay(`${day}T12:00`)}</span>}
                        <ForgetButton id={r.id} label={what} />
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}
            <div><ForgetAll /></div>
          </>
        )}
      </div>
    </>
  );
}
