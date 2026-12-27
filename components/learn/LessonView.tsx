"use client";

import { postAI, type AIPhase, type Report } from "@/lib/ai/progress";
import { AIWait } from "@/components/ui/AIWait";
import { StudyBackup } from "@/components/learn/StudyBackup";

import { SaveNotice, useSave } from "./SaveNotice";
import { useEffect, useState } from "react";
import { Lightbulb, RotateCcw } from "lucide-react";
import type { LessonOut } from "@/lib/ai/schemas";
import { nextStepAfter } from "@/lib/flow";
import { summarizeChecks, type CheckSummary } from "@/lib/checks";
import { recordOutcome } from "@/app/app/map/[id]/learn-actions";
import { QuestionCard, type QuestionResult } from "./QuestionCard";
import { NextStepBar } from "./NextStepBar";
import { Play } from "./Play";
import { MathText } from "@/components/ui/MathText";
import { exampleFigure, looksMath } from "@/lib/maths";
import { workedSteps } from "@/lib/ai/wording";

type Lesson = LessonOut;

async function fetchLesson(mapId: string, nodeId: string, report?: Report): Promise<Lesson> {
  const res = await postAI("/api/ai/lesson", { mapId, nodeId }, report);
  const body = await res.json();
  if (!res.ok) throw new Error(body.error ?? "Couldn't write the lesson.");
  return body;
}

export function LessonView({ mapId, nodeId, nodeName, target, load = fetchLesson, persist = true, onChecked, onComplete }: { mapId: string; nodeId: string; nodeName: string; target?: string | null; load?: (mapId: string, nodeId: string, report?: Report) => Promise<Lesson>; persist?: boolean; /** Told the score as soon as the last check is answered. */ onChecked?: (checks: CheckSummary) => void; onComplete?: (checks: CheckSummary) => void }) {
  const { save, retry } = useSave();
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [progress, setProgress] = useState<AIPhase>();
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [phase, setPhase] = useState<"read" | "check" | "done">("read");
  const [results, setResults] = useState<QuestionResult[]>([]);

  useEffect(() => {
    let cancelled = false;
    load(mapId, nodeId, (p) => { if (!cancelled) setProgress(p); })
      .then((l) => !cancelled && setLesson(l))
      .catch((e) => !cancelled && setError(e instanceof Error ? e.message : "Couldn't write the lesson."));
    return () => {
      cancelled = true;
    };
  }, [mapId, nodeId, load, attempt]);

  function onCheck(r: QuestionResult) {
    const all = [...results, r];
    setResults(all);
    if (lesson && all.length >= lesson.check.length) {
      setPhase("done");
      const sum = summarizeChecks(all);
      onChecked?.(sum);
      if (persist)
        save(() => recordOutcome({
          mapId,
          nodeId,
          mastery: sum.passed ? "amber" : null,
          ifCurrentIn: ["gap", "untested"],
          misconceptions: all.filter((x) => !x.correct).map((x) => ({ tag: x.chosen.misconceptionTag, text: x.chosen.misconception })),
          session: `Lesson on ${nodeName}: ${sum.right}/${sum.total} checks right, ${sum.sure} sure`,
        }));
    }
  }

  if (error)
    return (
      <div role="alert" className="card p-6 grid gap-3 max-w-2xl">
        <p className="font-semibold">{error}</p>
        <button className="btn btn-soft justify-self-start" onClick={() => { setProgress(undefined); setError(null); setAttempt((a) => a + 1); }}><RotateCcw size={16} aria-hidden /> Try again</button>
        {persist && <StudyBackup mapId={mapId} nodeId={nodeId} mode="lesson" />}
      </div>
    );
  if (!lesson)
    return (
      <AIWait phase={progress} label={persist ? `Writing a lesson on ${nodeName} from your notes…` : `Opening the lesson on ${nodeName}…`} />
    );

  const sum = summarizeChecks(results);
  const unsureRight = sum.right - sum.sure;
  const maths = looksMath(lesson.keyIdea, lesson.explanation, lesson.workedExample), toy = exampleFigure(lesson.workedExample), example = workedSteps(lesson.workedExample);
  return (
    <div className="grid gap-5">
      <SaveNotice retry={retry} />
      <section className={`print-card p-6 sm:p-9 ${toy ? "grid items-center gap-x-12 gap-y-7 lg:grid-cols-[minmax(0,1fr)_minmax(0,400px)]" : ""}`} aria-labelledby="key-h">
        <div>
          <p id="key-h" className="flex items-center gap-2 font-semibold text-muted"><Lightbulb size={18} aria-hidden /> The key idea</p>
          <p className="mt-3 max-w-[20em] font-display text-[clamp(26px,3.2vw,42px)] font-bold leading-[1.12] tracking-[-0.02em]"><MathText text={lesson.keyIdea} maths={maths} /></p>
        </div>
        {toy && <Play toy={toy} />}
      </section>
      <div className="grid items-start gap-5 lg:grid-cols-2">
      <section className="card p-6 grid gap-3 text-[1.05rem] leading-relaxed" aria-label="Explanation">
        {lesson.explanation.split(/\n{2,}/).map((p, i) => <p key={i}><MathText text={p} maths={maths} /></p>)}
        {lesson.cites.length > 0 && <p className="text-sm text-muted">From your notes, p. {lesson.cites.join(", ")}</p>}
      </section>
      <section className="card p-6" aria-labelledby="ex-h">
        <h2 id="ex-h" className="text-xl font-bold">Worked example</h2>
        {example.problem && <p className="mt-2 font-semibold"><MathText text={example.problem} maths={maths} /></p>}
        <ol className="mt-3 grid gap-2">
          {example.steps.map((l, i) => (
            <li key={i} className="flex gap-3"><span className="grid place-items-center size-7 shrink-0 rounded-full bg-paper-2 text-sm font-bold">{i + 1}</span><span className="pt-0.5 whitespace-pre-wrap"><MathText text={l} maths={maths} /></span></li>
          ))}
        </ol>
      </section>
      </div>

      {phase === "read" && <button data-guide="ready" className="btn btn-primary justify-self-start" onClick={() => setPhase("check")}>I&apos;m ready: check me</button>}
      {phase === "check" && lesson.check[results.length] && (
        <div className="w-full max-w-3xl justify-self-center"><QuestionCard key={results.length} label={`Quick check ${results.length + 1} of ${lesson.check.length}`} question={lesson.check[results.length]} onDone={onCheck} /></div>
      )}
      {phase === "done" && (
        <>
          <div className="card p-5" role="status">
            <p className="font-display text-2xl font-bold">{sum.right} of {sum.total} right</p>
            {unsureRight > 0 && <p className="mt-1 font-semibold">You got {unsureRight === 1 ? "one" : unsureRight} of them right without being sure.</p>}
            <p className="text-muted mt-1">{sum.passed ? (onComplete ? "Good. Now see if it holds up." : "Good. Now prove it: explain it to a classmate in your own words.") : "Not there yet. Read the explanation again, then retry the checks, or carry on and see what the next step finds."}</p>
            {onComplete && <button className="btn btn-primary btn-sm mt-3 mr-2" onClick={() => onComplete(sum)}>Continue</button>}
            {!sum.passed && <button className="btn btn-soft btn-sm mt-3" onClick={() => { setResults([]); setPhase("read"); }}><RotateCcw size={16} aria-hidden /> Read again</button>}
          </div>
          {sum.passed && !onComplete &&<NextStepBar mapId={mapId} step={nextStepAfter({ kind: "lesson", nodeId })} nodeName={nodeName} target={target} note="Explaining it is the best test of understanding." />}
        </>
      )}
    </div>
  );
}
