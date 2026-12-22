import { notFound } from "next/navigation";
import { AppShell, PageHeader } from "@/components/shell/AppShell";
import { PlannerView } from "@/components/planner/PlannerView";

const soon = (d: number) => new Date(Date.now() + d * 864e5).toISOString();

/** Development only: the planner with a few dates in it. */
export default function DevPlanner() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <AppShell userName="Sample student">
      <PageHeader title="Planner" sub="Test dates, quizzes and what to do next, in one place." />
      <div className="px-4 sm:px-6 lg:px-8">
        <PlannerView
          subjects={[{ id: "s1", name: "Maths", color: "#3d8bd4" }, { id: "s2", name: "Physics", color: "#7d5bbe" }]}
          events={[{ id: "e1", subject_id: "s1", kind: "exam", title: "Calculus mid-term", starts_at: soon(6) }, { id: "e2", subject_id: "s2", kind: "quiz", title: "Mechanics quiz", starts_at: soon(3) }]}
          todos={[{ id: "t1", title: "Redo question 4", due_date: null, subject_id: "s1", topic_id: null, done: false, created_at: soon(0) }]}
        />
      </div>
    </AppShell>
  );
}
