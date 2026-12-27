"use client";

import { flawLine } from "@/lib/milestones";
import { postAI, type AIPhase, type Report } from "@/lib/ai/progress";
import { AIWait } from "@/components/ui/AIWait";
import { StudyBackup } from "@/components/learn/StudyBackup";

import { SaveNotice, useSave } from "./SaveNotice";
import { useEffect, useState } from "react";
import { Check, RotateCcw, ShieldAlert } from "lucide-react";
import { nextStepAfter } from "@/lib/flow";
import { recordOutcome } from "@/app/app/map/[id]/learn-actions";
import { MasteredMoment } from "./MasteredMoment";
import { MedalEarned } from "@/components/awards/MedalEarned";
import { MathText } from "@/components/ui/MathText";
import { looksMath } from "@/lib/maths";
import { NextStepBar } from "./NextStepBar";
import { StudyUpdate, useStudy } from "@/components/travel/StudyProvider";

type Round = { roundId: string; problem: string; steps: { id: string; text: string }[]; flawCount: number };
type Fix = { id: string; text: string; misconceptionTag: string; misconception: string; fix: string };
type Graded = { hits: string[]; misses: string[]; falsePicks: string[]; passed: boolean; fixes: Fix[] };
type Api = { create(): Promise<Round>; grade(roundId: string, picked: string[]): Promise<Graded> };

function liveApi(mapId: string, nodeId: string, report?: Report): Api {
  const post = async (body: object) => {
    const res = await postAI("/api/ai/flaw", body, report);
    const json = await res.json();
    if (!res.ok) throw new Error(json.error ?? "Something went wrong.");
    return json;
  };
  return { create: () => post({ mode: "create", mapId, nodeId }), grade: (roundId, picked) => post({ mode: "grade", roundId, picked }) };
}

export function FindTheFlaw({ mapId, nodeId, nodeName, target, targetName, opens = [], api, persist = true, onGraded }: { mapId: string; nodeId: string; nodeName: string; target?: string | null; targetName?: string | null; opens?: string[]; api?: Api; persist?: boolean; /** Told the result as soon as it is marked. */ onGraded?: (passed: boolean) => void }) {
  const study = useStudy();
  const { save, retry } = useSave();
  const [round, setRound] = useState<Round | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [graded, setGraded] = useState<Graded | null>(null);
  const [progress, setProgress] = useState<AIPhase>();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (api ?? liveApi(mapId, nodeId, (p) => { if (!cancelled) setProgress(p); }))
      .create()
      .then((r) => !cancelled && setRound(r))
      .catch((e) => !cancelled && setError(e instanceof Error ? e.message : "Couldn't write the challenge."));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapId, nodeId, attempt]);

  async function submit() {
    if (!round) return;
    setBusy(true);
    try {
      const g = await (api ?? liveApi(mapId, nodeId)).grade(round.roundId, picked);
      setGraded(g);
      onGraded?.(g.passed);
      if (persist)
        save(() => recordOutcome({
          mapId,
          nodeId,
          mastery: g.passed ? "green" : "amber",
          misconceptions: g.fixes.filter((f) => g.misses.includes(f.id)).map((f) => ({ tag: f.misconceptionTag, text: f.misconception })),
          session: flawLine(nodeName, g.passed),
        }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't check your answer.");
    } finally {
      setBusy(false);
    }
  }

  if (error)
    return (
      <div role="alert" className="card p-6 grid gap-3 max-w-2xl">
        <p className="font-semibold">{error}</p>
        <button className="btn btn-soft justify-self-start" onClick={() => { setProgress(undefined); setError(null); setRound(null); setGraded(null); setPicked([]); setAttempt((a) => a + 1); }}><RotateCcw size={16} aria-hidden /> Try again</button>
        {persist && <StudyBackup mapId={mapId} nodeId={nodeId} mode="flaw" />}
      </div>
    );
  if (!round)
    return (
      <AIWait phase={progress} label={`Preparing a challenge on ${nodeName}…`} />
    );

  const maths = looksMath(round.problem, ...round.steps.map((s) => s.text));
  const fixFor = (id: string) => graded?.fixes.find((f) => f.id === id);
  return (
    <div className="grid gap-4">
      <SaveNotice retry={retry} />
      <div className="grid items-start gap-x-8 gap-y-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <section className="card p-6 lg:sticky lg:top-6">
        <p className="flex items-center gap-2 text-sm font-semibold text-muted"><ShieldAlert size={16} aria-hidden /> A classmate&apos;s solution</p>
        <p className="mt-2 font-display text-2xl font-bold whitespace-pre-wrap"><MathText text={round.problem} maths={maths} /></p>
        <p className="mt-2 text-muted">
          {round.flawCount === 1 ? "There is one mistake" : `There are ${round.flawCount} mistakes`} in the working below. {round.flawCount === 1 ? "Tap the step where it first goes wrong. The ones that only follow from it are fine." : "Tap the steps where it goes wrong."}
        </p>
      </section>
      <ol className="grid gap-2" aria-label="Solution steps">
        {round.steps.map((s, i) => {
          const on = picked.includes(s.id);
          const g = graded ? (graded.hits.includes(s.id) ? "hit" : graded.misses.includes(s.id) ? "miss" : graded.falsePicks.includes(s.id) ? "false" : "ok") : null;
          const fix = fixFor(s.id);
          return (
            <li key={s.id}>
              <button
                data-guide="flaw-step" data-step={s.id}
                disabled={Boolean(graded)}
                aria-pressed={on}
                onClick={() => setPicked((p) => (on ? p.filter((x) => x !== s.id) : [...p, s.id]))}
                className={`w-full text-left rounded-2xl border-2 px-4 py-3 flex gap-3 transition-colors ${
                  g === "hit" ? "border-m-green bg-m-green/10" : g === "miss" ? "border-m-gap bg-m-gap/10" : g === "false" ? "border-m-amber bg-m-amber/10" : on ? "border-ink bg-indigo/10" : "border-line bg-card hover:border-ink/50"
                }`}
              >
                <span className="grid place-items-center size-7 shrink-0 rounded-full bg-paper-2 text-sm font-bold" aria-hidden>{i + 1}</span>
                <span className="flex-1">
                  <span className="block whitespace-pre-wrap"><MathText text={s.text} maths={maths} /></span>
                  {g === "hit" && <span className="block mt-1 text-sm font-semibold text-good">Caught it.</span>}
                  {g === "miss" && <span className="block mt-1 text-sm font-semibold text-bad">You missed this one.</span>}
                  {g === "false" && <span className="block mt-1 text-sm font-semibold">This step was actually fine.</span>}
                  {fix && (
                    <span className="block mt-2 rounded-xl bg-paper px-3 py-2 text-sm">
                      <strong>Should be:</strong> <MathText text={fix.fix} maths={maths} />
                      <br />
                      <span className="text-muted">The mix-up: {fix.misconception}</span>
                    </span>
                  )}
                </span>
                {on && !graded && <Check className="shrink-0" aria-hidden />}
              </button>
            </li>
          );
        })}
      {!graded && (
        <li className="mt-2"><button data-guide="flaw-check" className="btn btn-primary" disabled={busy || picked.length === 0} onClick={submit}>
          {busy ? "Checking…" : picked.length ? `Check my ${picked.length === 1 ? "pick" : "picks"}` : "Tap a step first"}
        </button></li>
      )}
      </ol>
      </div>
      {graded && (
        <>
          {graded.passed ? (
            <>
              <MasteredMoment nodeName={nodeName} opens={opens} target={targetName} />
              {study && <MedalEarned graph={study.graph} mastery={{ ...study.mastery, [nodeId]: "green" }} gained={nodeId} subject={study.subject?.name ?? "this subject"} icon={study.subject?.icon} />}
            </>
          ) : (
            <p className="font-display text-2xl font-bold" role="status">Not quite. Look at the fixes above.</p>
          )}
          {(() => {
            const step = nextStepAfter({ kind: "flaw", nodeId, passed: graded.passed, target });
            return (
              <StudyUpdate mastery={{ [nodeId]: graded.passed ? "green" : "amber" }}>
              <NextStepBar
                mapId={mapId}
                step={step}
                nodeName={step.feature === "retest" ? targetName ?? nodeName : nodeName}
                target={target}
                note={
                  !graded.passed
                    ? "Let's go over the idea once more."
                    : step.feature === "retest"
                      ? `${nodeName} is fixed and will be checked again tomorrow. Now see if ${targetName ?? "the original topic"} makes sense.`
                      : "It's now marked understood. Asteria will check it again tomorrow so it sticks."
                }
              />
              </StudyUpdate>
            );
          })()}
        </>
      )}
    </div>
  );
}
