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
  const pages = Object.entries(session.notes).map(([nodeId, n]) => ({ nodeId, name: demoGraph.nodes.find((x) => x.id === nodeId)!.name, ...n })).reverse();
  const won = {
    ...milestones({ mixedUp: session.found ? [session.mastery[session.found.focus]] : [], sessions: [], pages: pages.length, tests: [test.map((id) => session.mastery[id] ?? "untested")], reviewStep: 0 }),
    // The way back up: something underneath was found and fixed, and a fresh question on the one they were stuck on went right.
    full: Boolean(session.found && session.target && session.found.focus !== session.target && session.retests[session.target] && session.mastery[session.target] === "green"),
    taught: Object.values(session.taught).includes("correct"),
    caught: Object.values(session.flaws).includes(true),
  };
  return <Cabinet subjects={[sampleSubject(session.mastery)]} won={won} base="/try/map?from=" pages={pages} teach="/try/teachback?node=fractions" sample />;
}
