import Link from "next/link";
import { ArrowRight, CalendarPlus } from "lucide-react";
import { Medal } from "@/components/awards/Medal";
import { Countdown, LocalDay } from "@/components/planner/Countdown";
import { Ticks } from "@/components/ui/Ticks";
import type { EventRow, TodoRow } from "@/lib/db/types";
import type { NextMove } from "@/lib/focus";
import type { Mastery } from "@/lib/graph/types";
import { medalFor, nextMedal } from "@/lib/medals";
import { NextMoveHero, type HeroMap } from "./NextMoveHero";
import { TodayTodos } from "./TodayTodos";

export type HomeSubject = { id: string; name: string; color: string; icon: string; /** One per concept, or null without a map. */ states: Mastery[] | null };
export type HomeTest = Pick<EventRow, "id" | "title" | "starts_at" | "subject_id"> & { /** The topics on it, once the student has said what they are. */ topics: Mastery[] | null; hasMap: boolean };

/** Home answers three questions, in order: what now, how far am I, and what's coming. */
export function HomeView({ map, move, due, upcoming, subjects, tests, todos }: {
  map: HeroMap | null; move: NextMove; due: string[]; upcoming?: { name: string; iso: string };
  subjects: HomeSubject[]; tests: HomeTest[]; todos: TodoRow[];
}) {
  const [test, ...later] = tests;
  const reviewIsMain = due.length > 0 && (move.kind === "done" || move.kind === "diagnose");
  return (
    <div className="px-4 pb-12 pt-4 sm:px-6 lg:px-8 lg:pt-6">
      <NextMoveHero map={map} move={move} due={due} subject={subjects.at(-1)?.id} />

      {due.length > 0 && !reviewIsMain && (
        <Link href="/app/review" className="mt-3 flex min-h-14 flex-wrap items-center gap-x-3 rounded-2xl bg-indigo/10 px-5 py-3 font-semibold hover:bg-indigo/15">
          {due.length} quick {due.length === 1 ? "check" : "checks"} due <span className="min-w-0 flex-1 truncate font-normal text-ink-2">{due.slice(0, 3).join(", ")}</span>
          <span className="inline-flex items-center gap-1.5 text-indigo">About {due.length} min <ArrowRight size={16} aria-hidden /></span>
        </Link>
      )}

      <div className="mt-9 grid gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <section aria-labelledby="subj-h">
          <div className="flex items-baseline justify-between gap-4">
            <h2 id="subj-h" className="text-2xl font-bold">Your subjects</h2>
            <Link href="/app/subjects" className="inline-flex min-h-11 items-center text-sm font-semibold text-indigo underline-offset-4 hover:underline">All subjects</Link>
          </div>
          {subjects.length === 0 ? (
            <p className="mt-2 max-w-[34em] text-muted">Add the class you&apos;re most worried about. Its map and medal will show up here.</p>
          ) : (
            <ul className="-mx-3 mt-1">
              {subjects.map((s) => <li key={s.id}><SubjectRow s={s} /></li>)}
            </ul>
          )}
        </section>

        <div className="grid content-start gap-9">
          <section aria-labelledby="test-h">
            <div className="flex items-baseline justify-between gap-4">
              <h2 id="test-h" className="text-2xl font-bold">Next test</h2>
              <Link href="/app/planner" className="inline-flex min-h-11 items-center text-sm font-semibold text-indigo underline-offset-4 hover:underline">Planner</Link>
            </div>
            {test ? <NextTest test={test} /> : (
              <Link href="/app/planner" className="mt-2 flex min-h-14 items-center gap-3 rounded-2xl border border-dashed border-[#a9afd4] px-5 font-semibold text-ink-2 hover:border-indigo hover:text-indigo"><CalendarPlus size={18} aria-hidden /> Add a test date</Link>
            )}
            {later.length > 0 && (
              <ul className="mt-3 grid gap-1 px-5 text-sm text-muted">
                {later.map((e) => <li key={e.id} className="flex justify-between gap-3"><span className="truncate">{e.title}</span><Countdown iso={e.starts_at} className="whitespace-nowrap" /></li>)}
              </ul>
            )}
            {upcoming && !due.length && <p className="mt-3 px-5 text-sm text-muted">Next quick check: {upcoming.name}, <LocalDay iso={upcoming.iso} /></p>}
          </section>
          <section aria-labelledby="todo-h">
            <h2 id="todo-h" className="text-2xl font-bold">To do</h2>
            <TodayTodos todos={todos} subjects={subjects} />
          </section>
        </div>
      </div>
    </div>
  );
}

function SubjectRow({ s }: { s: HomeSubject }) {
  const total = s.states?.length ?? 0, green = s.states?.filter((x) => x === "green").length ?? 0;
  const next = nextMedal(medalFor(green, total));
  return (
    <Link href={`/app/subjects/${s.id}`} className="group flex items-center gap-4 rounded-2xl px-3 py-3 transition-colors hover:bg-card">
      <Medal states={s.states ?? []} icon={s.icon} color={s.color} size={62} name={`medal-${s.id}`} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-display text-xl font-semibold">{s.name}</span>
        <span className="block text-sm text-muted">{total ? <>{green} of {total} understood{next && <span className="max-sm:hidden">, {next}</span>}</> : "Add notes to build its map"}</span>
      </span>
      <ArrowRight size={18} className="text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-indigo" aria-hidden />
    </Link>
  );
}

function NextTest({ test }: { test: HomeTest }) {
  const ready = test.topics?.filter((x) => x === "green").length ?? 0;
  const body = (
    <>
      <span className="flex items-baseline justify-between gap-4">
        <span className="min-w-0 truncate font-display text-lg font-semibold">{test.title}</span>
        <Countdown iso={test.starts_at} className="shrink-0 font-display text-lg font-semibold text-indigo" />
      </span>
      {test.topics?.length ? (
        <>
          <Ticks states={test.topics} label="Topics on this test" height={26} className="mt-4 max-w-56" />
          <span className="mt-3 flex items-center justify-between text-sm text-ink-2"><span><strong className="text-ink">{ready} of {test.topics.length}</strong> topics ready</span><span className="inline-flex items-center gap-1.5 font-semibold text-indigo">Test map <ArrowRight size={16} aria-hidden /></span></span>
        </>
      ) : <span className="mt-1 flex items-center justify-between gap-3 text-sm text-ink-2">{test.hasMap ? <><span>Say what&apos;s on it and get a map just for this test.</span><ArrowRight size={16} className="shrink-0 text-indigo" aria-hidden /></> : <LocalDay iso={test.starts_at} />}</span>}
    </>
  );
  const box = "mt-2 block rounded-2xl bg-card px-5 py-4 ring-1 ring-line";
  return test.hasMap && test.subject_id ? <Link href={`/app/subjects/${test.subject_id}/test/${test.id}`} className={`${box} transition-shadow hover:ring-indigo`}>{body}</Link> : <div className={box}>{body}</div>;
}
