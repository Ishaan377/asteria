import { notFound } from "next/navigation";
import { AppShell, PageHeader } from "@/components/shell/AppShell";
import { HomeView, type HomeSubject } from "@/components/dashboard/HomeView";
import { Cabinet } from "@/components/awards/Cabinet";
import { AccountView } from "@/components/settings/AccountView";
import { SubjectsView } from "@/components/subjects/SubjectsView";
import { demoGraph, demoMastery } from "@/lib/demo/calculus";
import { denseGraph, denseMastery } from "@/lib/dev/dense";
import { nextMove } from "@/lib/focus";
import type { Mastery } from "@/lib/graph/types";
import type { NotePage } from "@/lib/notebook";
import { orderedStates } from "@/lib/states";

const fill = (total: number, green: number, amber = 0): Mastery[] => Array.from({ length: total }, (_, i) => (i < green ? "green" : i < green + amber ? "amber" : "untested"));

const pages: NotePage[] = [
  { nodeId: "fractions", name: "Fractions", words: "You divide both the top and the bottom by the same number, and it stays the same amount.", day: "2026-12-27" },
  { nodeId: "osmosis", name: "Osmosis", words: "Water moves through the membrane to the side with more salt, because there is less water on that side. The salt can't get through, so the water does.", day: "2026-12-24" },
  { nodeId: "slope", name: "Slope", words: "It's how much the line goes up for every one step you go across.", day: "2026-12-21" },
];

const soon = (d: number) => new Date(Date.now() + d * 864e5).toISOString();

/** Development only: Home, every subject with ?subjects, the medal cabinet with ?medals, the account with ?account. ?new is a student's first visit; ?due adds reviews. */
export default async function DevHome({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const q = await searchParams, fresh = q.new !== undefined;
  const map = { id: "sample", title: "Differential calculus", subjectName: "Maths: differential calculus", graph: demoGraph, mastery: demoMastery };
  const subjects: HomeSubject[] = fresh ? [] : [
    { id: "s1", name: "Maths: differential calculus", color: "#3d8bd4", icon: "calculator", states: orderedStates(demoGraph, demoMastery) },
    { id: "s2", name: "Physics: mechanics", color: "#7d5bbe", icon: "atom", states: orderedStates(denseGraph, denseMastery) },
    { id: "s3", name: "Cell biology", color: "#2a9d8f", icon: "dna", states: fill(18, 12, 2) },
    { id: "s4", name: "World history: 1914 to 1945", color: "#ff713b", icon: "globe", states: fill(12, 12) },
    { id: "s5", name: "English literature", color: "#b23a5b", icon: "pen", states: null },
  ];
  return (
    <AppShell userName="Sample student">
      {q.medals !== undefined ? <Cabinet subjects={subjects} won={{ fixed: !fresh, full: !fresh, taught: !fresh, pages: false, caught: false, ready: false, kept: false }} base="/dev/subject?id=" pages={fresh ? [] : pages} teach="/dev/home" /> : q.account !== undefined ? <AccountView name={fresh ? "Guest" : "Sample student"} email="student@example.com" guest={fresh} subjects={subjects} /> : q.subjects !== undefined ? <><PageHeader title="Subjects" /><div className="px-4 pb-10 sm:px-6 lg:px-8"><SubjectsView subjects={subjects} /></div></> : (
        <HomeView
          map={fresh ? null : map} move={nextMove(fresh ? null : demoGraph, demoMastery)} due={q.due !== undefined ? ["Functions", "Reading graphs"] : []} upcoming={fresh ? undefined : { name: "Functions", iso: soon(2) }} subjects={subjects}
          tests={fresh ? [] : [
            { id: "e1", title: "Calculus mid-term", starts_at: soon(6), subject_id: "s1", hasMap: true, topics: ["green", "green", "gap", "amber", "untested"] },
            { id: "e2", title: "Mechanics quiz", starts_at: soon(13), subject_id: "s2", hasMap: true, topics: null },
          ]}
          todos={fresh ? [] : [{ id: "t1", title: "Redo question 4 from the past paper", due_date: null, subject_id: "s1", topic_id: null, done: false, created_at: soon(0) }]}
        />
      )}
    </AppShell>
  );
}
