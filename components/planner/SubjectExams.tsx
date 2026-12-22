"use client";

import { useRef, useTransition } from "react";
import Link from "next/link";
import { ArrowRight, CalendarPlus, Trash2 } from "lucide-react";
import { deleteEvent } from "@/app/app/planner/actions";
import type { EventRow } from "@/lib/db/types";
import { Countdown, LocalDay } from "./Countdown";
import { EventDialog, type EventDialogHandle } from "./EventDialog";

/** `plans`: how ready each test's topics are. Left out for tests that are over, and null while there is no map to plan on. */
export function SubjectExams({ subjectId, events, subjectName = "", plans }: { subjectId: string; events: EventRow[]; subjectName?: string; plans: Record<string, { ready: number; total: number }> | null }) {
  const dlg = useRef<EventDialogHandle>(null);
  const [, start] = useTransition();
  return (
    <div>
      {events.length === 0 ? (
        <p className="text-muted">Add a test, say what&apos;s on it, and get a map of just that.</p>
      ) : (
        <ul className="grid gap-2">
          {events.map((e) => (
            <li key={e.id} className="flex items-center gap-3 rounded-2xl bg-paper px-4 py-2">
              <span className="flex-1 min-w-0">
                <span className="block font-semibold truncate">{e.title}</span>
                <span className="block text-sm text-muted"><LocalDay iso={e.starts_at} />, <Countdown iso={e.starts_at} className="lowercase" /></span>
                {plans?.[e.id] && (
                  <Link href={`/app/subjects/${subjectId}/test/${e.id}`} className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-indigo underline-offset-4 hover:underline">
                    {plans[e.id].total ? `${plans[e.id].ready} of ${plans[e.id].total} topics ready` : "Say what's on it"} <ArrowRight size={16} aria-hidden />
                  </Link>
                )}
              </span>
              <button className="grid place-items-center size-11 rounded-full hover:bg-card" aria-label={`Delete ${e.title}`} onClick={() => start(async () => { await deleteEvent(e.id, subjectId); })}>
                <Trash2 size={16} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      <button className="btn btn-soft btn-sm mt-3" onClick={() => dlg.current?.open({ subjectId })}>
        <CalendarPlus size={16} aria-hidden /> Add a test
      </button>
      <EventDialog ref={dlg} subjects={[{ id: subjectId, name: subjectName || "This subject" }]} />
    </div>
  );
}
