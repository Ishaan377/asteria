import type { Metadata } from "next";
import { PageHeader } from "@/components/shell/AppShell";
import { AddSubjectButton } from "@/components/subjects/AddSubjectDialog";
import { SubjectsView } from "@/components/subjects/SubjectsView";
import { requireUser } from "@/lib/auth";
import { loadSubjects } from "@/lib/db/subjects";

export const metadata: Metadata = { title: "Subjects" };

export default async function SubjectsPage() {
  await requireUser("/app/subjects");
  const subjects = await loadSubjects();
  return (
    <>
      <PageHeader title="Subjects" action={subjects.length ? <AddSubjectButton /> : undefined} />
      <div className="px-4 pb-10 sm:px-6 lg:px-8"><SubjectsView subjects={subjects} /></div>
    </>
  );
}
