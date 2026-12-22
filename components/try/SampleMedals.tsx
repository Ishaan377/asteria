"use client";

import { Cabinet } from "@/components/awards/Cabinet";
import { demoGraph } from "@/lib/demo/calculus";
import { readSampleTest } from "@/lib/demo/scope";
import { sampleSubject } from "@/lib/demo/subject";
import { milestones } from "@/lib/milestones";
import { scopeIds } from "@/lib/testmap";
import { useSample } from "./SampleProvider";

/** The medal cabinet, holding only what this visitor has shown in this tab. */
export function SampleMedals() {
  const { session, ready } = useSample();
  if (!ready) return <div className="min-h-[60svh]" />;
  const test = scopeIds(readSampleTest(), demoGraph);
  const won = {
    ...milestones({ mixedUp: session.found ? [session.mastery[session.found.focus]] : [], sessions: [], tests: [test.map((id) => session.mastery[id] ?? "untested")], reviewStep: 0 }),
    taught: Object.values(session.taught).includes("correct"),
    caught: Object.values(session.flaws).includes(true),
  };
  return <Cabinet subjects={[sampleSubject(session.mastery)]} won={won} base="/try/map?from=" />;
}
