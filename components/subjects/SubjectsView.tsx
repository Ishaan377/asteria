import Link from "next/link";
import { Medal } from "@/components/awards/Medal";
import { FirstNotes } from "@/components/upload/FirstNotes";
import { AddSubjectButton } from "./AddSubjectDialog";
import type { HomeSubject } from "@/components/dashboard/HomeView";
import { medalFor, nextMedal, TIER_NAME } from "@/lib/medals";

/** Every subject with its medal. */
export function SubjectsView({ subjects }: { subjects: HomeSubject[] }) {
  const rows = subjects.map((s) => ({ ...s, total: s.states?.length ?? 0, green: s.states?.filter((x) => x === "green").length ?? 0 })).map((s) => ({ ...s, medal: medalFor(s.green, s.total) }));
  if (!rows.length)
    return (
      <section aria-labelledby="first-h" className="grid items-center gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-12">
        <div>
          <h2 id="first-h" className="text-[clamp(26px,3vw,38px)] font-bold">Start with the one you&apos;re most worried about</h2>
          <p className="mt-3 max-w-[30em] text-lg text-ink-2">Drop in your notes for it. Asteria finds the topics and works out which ones rest on which.</p>
          <div className="mt-3"><AddSubjectButton quiet /></div>
        </div>
        <div className="rounded-[23px] ring-1 ring-line"><FirstNotes /></div>
      </section>
    );
  return (
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {rows.map((s) => (
          <li key={s.id}>
            <Link href={`/app/subjects/${s.id}`} className="flex h-full items-center gap-5 rounded-[22px] bg-card p-5 ring-1 ring-line transition-shadow hover:ring-indigo">
              <Medal states={s.states ?? []} icon={s.icon} color={s.color} size={96} name={`medal-${s.id}`} />
              <span className="min-w-0">
                <span className="block font-display text-xl font-semibold leading-tight [overflow-wrap:anywhere]">{s.name}</span>
                <span className="mt-1.5 block text-sm text-ink-2">{s.total ? `${s.green} of ${s.total} understood` : "No map yet"}</span>
                <span className="mt-0.5 block text-sm text-muted">{!s.total ? "Add notes to build it" : s.medal.tier === "none" ? nextMedal(s.medal) : `${TIER_NAME[s.medal.tier]} medal${s.medal.next ? `, ${nextMedal(s.medal)}` : ""}`}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
  );
}
