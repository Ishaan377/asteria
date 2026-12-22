import Link from "next/link";
import { ArrowLeft, ChevronDown } from "lucide-react";
import type { EventRow, MapRow, MaterialRow, SubjectRow, TopicRow } from "@/lib/db/types";
import type { Mastery } from "@/lib/graph/types";
import { daysUntil } from "@/lib/planner";
import { subjectProgress } from "@/lib/progress";
import { TopicList } from "@/components/subjects/TopicList";
import { Medal } from "@/components/awards/Medal";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { SubjectMenu } from "@/components/subjects/SubjectMenu";
import { MaterialsPanel } from "@/components/upload/MaterialsPanel";
import { SubjectExams } from "@/components/planner/SubjectExams";
import { SubjectMap } from "@/components/subjects/SubjectMap";
import { Legend } from "@/components/map/Legend";
import { masteryCounts } from "@/lib/focus";
import { medalFor, nextMedal, TIER_NAME } from "@/lib/medals";
import { orderedStates } from "@/lib/states";
import { readiness, scopeIds, type TestScope } from "@/lib/testmap";

const isOver = (iso: string) => daysUntil(iso, new Date()) < 0;

/** One subject: the map first, then the student's own checklist, notes and exams. Pure layout, so it can be previewed with sample data. */
export function SubjectView({
  subject,
  topics,
  materials,
  map,
  mastery,
  events,
  scopes = {},
}: {
  subject: Pick<SubjectRow, "id" | "name" | "color" | "icon" | "published">;
  topics: TopicRow[];
  materials: MaterialRow[];
  map: MapRow | null;
  mastery: Record<string, Mastery>;
  events: EventRow[];
  /** What's on each test, by event, where the student has said. */
  scopes?: Record<string, TestScope>;
}) {
  const p = subjectProgress(topics, map ? map.nodes.map((n) => mastery[n.id] ?? "untested") : []);
  const graph = map ? { nodes: map.nodes, links: map.links } : null;
  const counts = graph ? masteryCounts(graph, mastery) : null;
  const medal = counts ? medalFor(counts.green, counts.total) : null;
  const menu = <SubjectMenu subjectId={subject.id} name={subject.name} published={subject.published} hasMap={Boolean(map)} />;

  const notes = (
    <section id="notes" aria-labelledby="notes-h" className="card min-w-0 scroll-mt-20 p-4 sm:p-5">
      <h2 id="notes-h" className="text-xl font-bold">{map ? "Your notes" : "Add notes to build your map"}</h2>
      {!map && <p className="mt-1 text-ink-2">Asteria reads them, works out which ideas depend on which, and draws the map you&apos;ll study from.</p>}
      <MaterialsPanel subjectId={subject.id} materials={materials} hasMap={Boolean(map)} />
    </section>
  );
  const exams = (
    <section id="exams" aria-labelledby="exams-h" className="card min-w-0 scroll-mt-20 p-4 sm:p-5">
      <h2 id="exams-h" className="mb-3 text-xl font-bold">Tests</h2>
      <SubjectExams
        subjectId={subject.id} subjectName={subject.name} events={events}
        plans={graph ? Object.fromEntries(events.filter((e) => e.kind !== "deadline" && !isOver(e.starts_at)).map((e) => [e.id, readiness(scopeIds(scopes[e.id], graph), mastery)])) : null}
      />
    </section>
  );
  // The student's own checklist. Closed until asked for once there is a map; without one, open only if it's in use.
  const checklist = (
    <details className="group card min-w-0 px-4 sm:px-5" open={!map && topics.length > 0}>
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 rounded-xl [&::-webkit-details-marker]:hidden">
        <h2 id="topics-h" className="text-xl font-bold">Your topics</h2>
        <span className="min-w-0 flex-1 text-sm text-muted">{topics.length ? `${p.done} of ${p.total} done` : "None yet"}</span>
        <ChevronDown size={20} aria-hidden className="shrink-0 transition-transform duration-200 group-open:rotate-180" />
      </summary>
      <div className="pb-5">
        <p className="mb-3 text-sm text-muted">Your own checklist and goals. {map ? "Ticking something off here doesn't change your map: only your answers do." : "You can use it with or without a map."}</p>
        {topics.length > 0 && <div className="mb-4 max-w-sm"><ProgressBar pct={p.pct} color={subject.color} label="Topics done" wide /></div>}
        <TopicList subjectId={subject.id} topics={topics} mastery={mastery} concepts={map?.nodes.map((n) => ({ id: n.id, name: n.name }))} />
      </div>
    </details>
  );

  return (
    <div className="px-4 pb-12 pt-3 sm:px-6 lg:px-8 lg:pt-5">
      <Link href="/app/subjects" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink">
        <ArrowLeft size={16} aria-hidden /> All subjects
      </Link>
      <header className="flex items-center gap-4 sm:gap-5">
        <Medal states={graph ? orderedStates(graph, mastery) : []} icon={subject.icon} color={subject.color} size={84} name={`medal-${subject.id}`} className="max-sm:scale-[.8] max-sm:-m-2" />
        <div className="min-w-0 flex-1">
          <h1 className="text-[clamp(23px,3.2vw,40px)] font-bold leading-[1.08] [overflow-wrap:anywhere]">{subject.name}</h1>
          <p className="mt-1 text-ink-2">
            {counts ? <><strong className="text-ink">{counts.green} of {counts.total}</strong> concepts understood{medal && <span className="text-muted">. {medal.tier !== "none" && `${TIER_NAME[medal.tier]} medal${medal.next ? ", " : ""}`}{nextMedal(medal)}</span>}</> : "No map yet"}
          </p>
        </div>
        {menu}
      </header>

      {map && graph && counts ? (
        <>
          <SubjectMap mapId={map.id} title={map.title} graph={graph} mastery={mastery} />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
            <Legend counts={counts} notes={false} />
            <nav aria-label="On this page" className="flex gap-x-5 text-sm font-semibold text-indigo">
              <a href="#notes" className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">Notes</a>
              <a href="#exams" className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">Tests</a>
            </nav>
          </div>
          <div className="mt-4 grid gap-4">
            {checklist}
            <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
              {notes}
              {exams}
            </div>
          </div>
        </>
      ) : (
        <div className="mt-5 grid items-start gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
          {notes}
          <div className="grid gap-4">
            {checklist}
            {exams}
          </div>
        </div>
      )}
    </div>
  );
}
