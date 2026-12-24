import Link from "next/link";
import { CalendarClock, ClipboardCheck, Hammer, Megaphone, Search, type LucideIcon } from "lucide-react";
import type { HomeSubject } from "@/components/dashboard/HomeView";
import { Lamp } from "@/components/ui/Lamp";
import { medalFor, nextMedal, TIER_NAME, trophyFor } from "@/lib/medals";
import { MILESTONES, type MilestoneId } from "@/lib/milestones";
import { Medal } from "./Medal";
import { MedalTrack } from "./MedalTrack";
import { Trophy } from "./Trophy";

const ICON: Record<MilestoneId, LucideIcon> = { fixed: Hammer, taught: Megaphone, caught: Search, ready: ClipboardCheck, kept: CalendarClock };
const STEPS = [{ level: 1, n: 1 }, { level: 2, n: 3 }, { level: 3, n: 5 }] as const;

/** Everything a student has earned, in one lit case. The same cabinet serves the app and the sample. */
export function Cabinet({ subjects, won, base }: { subjects: HomeSubject[]; won: Record<MilestoneId, boolean>; /** A subject's page is this plus its id. */ base: string }) {
  const rows = subjects.filter((s) => s.states?.length).map((s) => {
    const total = s.states!.length, green = s.states!.filter((x) => x === "green").length;
    return { ...s, states: s.states!, total, green, medal: medalFor(green, total) };
  });
  const held = rows.filter((s) => s.medal.tier !== "none"), trophy = trophyFor(rows.filter((s) => s.medal.tier === "gold").length);
  const only = rows.length === 1 ? rows[0] : null;
  return (
    <div className="mx-auto max-w-[1360px] px-4 pb-12 pt-4 sm:px-6 lg:px-8 lg:pt-6">
      <section aria-labelledby="medals-h" className="on-night cabinet overflow-hidden rounded-[26px]">
        <Lamp />
        <div className="grid lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)]">
          <div className="grid content-center justify-items-center px-6 pb-9 pt-10 text-center max-lg:order-2 max-lg:border-t max-lg:border-white/10 sm:px-8">
            <Trophy level={trophy.level} size={196} night />
            <span className="stand" aria-hidden />
            <h2 className="mt-2 text-2xl font-bold">{trophy.title}</h2>
            <p className="mt-2 max-w-[24em] text-[#c9cff5]">{trophy.level === 0 ? "Win it with one gold medal: every concept in a subject understood." : trophy.next ? `${trophy.next.more} more gold ${trophy.next.more === 1 ? "medal turns" : "medals turn"} it ${trophy.level === 1 ? "silver" : "gold"}.` : "As good as it gets. Keep passing your quick checks to hold on to it."}</p>
            <ol className="mt-6 flex items-end gap-6" aria-label="Trophy levels">
              {STEPS.map((s) => (
                <li key={s.level} className={`grid justify-items-center gap-1 text-sm font-semibold ${trophy.level >= s.level ? "" : "text-[#b9c0ee]"}`}>
                  <Trophy level={trophy.level >= s.level ? s.level : 0} size={40} night /> {s.n} gold
                </li>
              ))}
            </ol>
          </div>

          <div className="min-w-0 px-6 pb-9 pt-9 sm:px-10 lg:border-l lg:border-white/10">
            <h1 id="medals-h" className="text-[clamp(34px,4vw,54px)] font-bold leading-none">Medals</h1>
            <p className="mt-4 max-w-[36em] text-[1.05rem] text-[#c9cff5]">
              {held.length ? `You hold ${held.length} of ${rows.length}.` : "None yet, and that's fine."} Every tick on a ring is one concept your own answers have proven. Opening a page never lights one.
            </p>
            {only ? (
              <Link href={`${base}${only.id}`} className="group mt-9 flex flex-wrap items-center gap-x-10 gap-y-6 rounded-[20px]">
                <Medal states={only.states} icon={only.icon} color={only.color} size={188} name={`medal-${only.id}`} />
                <span className="min-w-[min(100%,280px)] flex-1">
                  <span className="block font-display text-2xl font-semibold underline-offset-4 group-hover:underline">{only.name}</span>
                  <span className="mt-1 block text-[#c9cff5]">{TIER_NAME[only.medal.tier]}{only.medal.tier !== "none" && " medal"}, {only.green} of {only.total} understood</span>
                  <MedalTrack green={only.green} total={only.total} className="mt-7 max-w-[460px]" />
                  <span className="mt-3 block text-sm font-semibold text-[#c9cff5]">{nextMedal(only.medal) ?? "Every concept, understood"}</span>
                </span>
              </Link>
            ) : rows.length ? (
              <ul className="shelf mt-9 grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-x-6 gap-y-8">
                {rows.map((s) => (
                  <li key={s.id}>
                    <Link href={`${base}${s.id}`} className="group grid h-full content-start justify-items-center gap-3 rounded-2xl text-center">
                      <Medal states={s.states} icon={s.icon} color={s.color} size={122} name={`medal-${s.id}`} />
                      <span className="font-display text-lg font-semibold leading-tight underline-offset-4 group-hover:underline [overflow-wrap:anywhere]">{s.name}</span>
                      <span className="mt-auto text-sm text-[#c9cff5]">{s.medal.tier === "none" ? "" : `${TIER_NAME[s.medal.tier]}. `}{nextMedal(s.medal) ?? "All of it"}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-9 max-w-[32em] rounded-[20px] border border-dashed border-white/25 px-6 py-8 text-[#c9cff5]">Your first subject gets the first ring. <Link href="/app/subjects" className="font-semibold text-white underline underline-offset-4">Add a subject</Link>, drop in your notes, and answer a few questions.</p>
            )}
          </div>
        </div>
      </section>

      <section aria-labelledby="firsts-h" className="mt-10">
        <h2 id="firsts-h" className="text-2xl font-bold">Firsts</h2>
        <ul className="mt-5 grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 lg:grid-cols-5">
          {MILESTONES.map((m) => {
            const Icon = ICON[m.id], done = won[m.id];
            return (
              <li key={m.id}>
                <span className={`grid size-16 place-items-center rounded-full ${done ? "bg-indigo text-white" : "border-2 border-dashed border-[#a9afd4] text-muted"}`} aria-hidden><Icon size={26} strokeWidth={1.9} /></span>
                <p className="mt-3 font-display text-lg font-semibold">{m.title}<span className="sr-only">{done ? ", earned" : ", not yet"}</span></p>
                <p className="mt-0.5 text-sm text-ink-2">{done ? "Done." : m.how}</p>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
