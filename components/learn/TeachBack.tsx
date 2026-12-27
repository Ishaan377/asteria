"use client";

import { taughtLine } from "@/lib/milestones";
import { noteFrom, noteLine } from "@/lib/notebook";
import { WritesItDown } from "@/components/awards/Notebook";
import { postAI, type AIPhase } from "@/lib/ai/progress";
import { AIWait } from "@/components/ui/AIWait";
import { useAIHelpers } from "@/components/ui/BackupChoice";
import type { PoseName } from "@/components/classmate/actor";
import { Bubble } from "@/components/classmate/Bubble";
import { Classmate } from "@/components/classmate/Classmate";
import { StudyBackup } from "@/components/learn/StudyBackup";
import { StudyUpdate, useStudy } from "@/components/travel/StudyProvider";
import { TravelLink } from "@/components/travel/TravelLink";

import { SaveNotice, useSave } from "./SaveNotice";
import { askGlance, useGlance, useReacting } from "./useGlance";
import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Mic, MicOff, Send, XCircle } from "lucide-react";
import type { TeachReport } from "@/lib/ai/schemas";
import { canFinish, mustFinish, type Turn } from "@/lib/teachback";
import { doubtedConcepts } from "@/lib/doubts";
import type { Glance } from "@/lib/glance";
import { appBase, nextStepAfter, STEP_LABEL, stepHref } from "@/lib/flow";
import { nextMastery } from "@/lib/mastery";
import { moodOf, type Mood } from "@/lib/mood";
import { useSpeechToText } from "@/lib/speech";
import { useLang } from "@/components/providers/LangProvider";
import { recordOutcome } from "@/app/app/map/[id]/learn-actions";
import { NextStepBar } from "./NextStepBar";
import { MathText } from "@/components/ui/MathText";
import { looksMath } from "@/lib/maths";

type Call = (body: { turns: Turn[]; finish?: boolean }) => Promise<{ reply?: string; mood?: Mood; report?: TeachReport; via?: string | null }>;

/** How Aster stands while he asks, and once he has heard you out. */
const STANCE: Record<Mood, PoseName> = { curious: "ask", puzzled: "unclear", surprised: "surprised", "got it": "gotit" };
const VERDICT: Record<TeachReport["verdict"], PoseName> = { correct: "gotit", partial: "think", wrong: "unclear" };
/** What his face says while you are still explaining, for anyone looking at their words and not at him. */
const FACE: Record<Glance, string> = { curious: "", puzzled: "Aster looks lost. Does that last part hold up?", "got it": "This is making sense to Aster." };

export function TeachBack({ mapId, nodeId, nodeName, target, concepts = [], call: callOverride, persist = true, onReport, disclosure, look, onComplete }: {
  mapId: string; nodeId: string; nodeName: string; target?: string | null;
  /** Every concept on the map, so a doubt the student mentions about another one can be suggested next. */
  concepts?: { id: string; name: string }[];
  call?: Call; persist?: boolean; onComplete?: () => void;
  /** Told the verdict as soon as the report is in, and what Aster wrote down if he understood. */
  onReport?: (r: TeachReport, note: { words: string; day: string } | null) => void;
  /** Where the words go, when that isn't the app's AI. */
  disclosure?: string;
  /** How he takes an unfinished explanation, when that isn't the app's AI. */
  look?: (soFar: string, turns: Turn[]) => Promise<Glance | null>;
}) {
  const { save, retry } = useSave();
  const { lang } = useLang();
  const base = useStudy()?.base ?? appBase(mapId);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState<"reply" | "report" | null>(null);
  const [progress, setProgress] = useState<AIPhase>();
  const [error, setError] = useState<string | null>(null);
  /** How Aster took the last thing he was told. */
  const [mood, setMood] = useState<Mood>("curious");
  /** Which AI wrote the latest question. */
  const [asker, setAsker] = useState<string | null>(null);
  const [report, setReport] = useState<TeachReport | null>(null), [note, setNote] = useState<{ words: string; day: string } | null>(null);
  const speech = useSpeechToText(lang);
  const endRef = useRef<HTMLDivElement>(null);
  const { adaption } = useAIHelpers(), [reacting, setReacting] = useReacting();
  // Only a fast AI can keep up with someone typing. In a study everyone gets the same, quieter Aster.
  const canReact = adaption && !callOverride && !onComplete;

  const call: Call =
    callOverride ??
    (async (body) => {
      const res = await postAI("/api/ai/teachback", { mapId, nodeId, ...body }, setProgress);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "The classmate didn't answer. Try again.");
      return json;
    });

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.motion === "reduce" ? "instant" : "smooth", block: "nearest" });
  }, [turns, report]);

  async function finish(all: Turn[]) {
    setProgress(undefined);
    setBusy("report");
    setError(null);
    try {
      const { report: r } = await call({ turns: all, finish: true });
      if (!r) throw new Error("No report.");
      // He only writes down what he has understood. In a study there is no notebook, so everyone gets the same.
      const words = r.verdict === "correct" && !onComplete ? noteFrom(all) : null, kept = words ? { words, day: new Date().toISOString().slice(0, 10) } : null;
      setReport(r);
      setNote(kept);
      onReport?.(r, kept);
      const unsure = doubtedConcepts(all, concepts, nodeId).map((id) => concepts.find((c) => c.id === id)!.name);
      if (persist)
        save(() => recordOutcome({
          mapId,
          nodeId,
          mastery: nextMastery("untested", r.verdict),
          misconceptions: r.wrong.map((w) => ({ tag: w.misconceptionTag, text: w.claim })),
          session: taughtLine(nodeName, r.verdict, unsure),
          note: words && noteLine(nodeName, words),
        }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "The report didn't come through. Your explanation is still here, so ask for it again.");
    } finally {
      setBusy(null);
    }
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const text = (draft || speech.transcript).trim();
    if (!text || busy) return;
    if (speech.listening) speech.stop();
    const next: Turn[] = [...turns, { role: "student", text }];
    setTurns(next);
    setDraft("");
    if (mustFinish(next)) return finish(next);
    setProgress(undefined);
    setBusy("reply");
    setError(null);
    try {
      const { reply = "Hmm, can you say more?", mood: felt, via } = await call({ turns: next });
      setAsker(via ?? null);
      setMood(felt ?? moodOf(reply));
      setTurns([...next, { role: "classmate", text: reply }]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Your classmate didn't get that. Your words are still here, so send them again.");
    } finally {
      setBusy(null);
    }
  }

  const value = speech.listening ? speech.transcript : draft;
  // His first words join the conversation once they've been answered. His latest are never in it: he is saying them.
  const opening = `Hey, I missed the class on ${nodeName}. Can you explain it to me like I've never heard of it?`, said: Turn[] = turns.length ? [{ role: "classmate", text: opening }, ...turns] : [];
  const asking = said.at(-1)?.role === "classmate" ? said.at(-1)!.text : turns.length ? "Sorry, I lost you for a second there." : opening, before = said.at(-1)?.role === "classmate" ? said.slice(0, -1) : said;
  const glance = useGlance(busy ? "" : value, look ? (soFar) => look(soFar, turns) : canReact && reacting ? (soFar) => askGlance({ concept: nodeName, said: soFar, asked: asking }) : undefined);
  const pose: PoseName = busy ? "think" : error ? "shy" : glance ? STANCE[glance] : draft || speech.listening ? "listen" : turns.length ? STANCE[mood] : "ask";
  // One mention of maths anywhere settles it for the whole conversation.
  const maths = looksMath(nodeName, ...turns.map((t) => t.text));

  if (report) {
    const step = nextStepAfter({ kind: "teachback", nodeId, verdict: report.verdict });
    const Icon = report.verdict === "correct" ? CheckCircle2 : XCircle;
    const unsure = onComplete ? [] : doubtedConcepts(turns, concepts, nodeId).map((id) => concepts.find((c) => c.id === id)!);
    return (
      <div className="grid gap-4">
        <SaveNotice retry={retry} />
        <section className="print-card grid grid-cols-[minmax(0,1fr)_auto] items-end gap-x-3 p-6 pr-3 sm:p-8 sm:pr-8" aria-labelledby="rep-h">
          <div className="self-center">
          <p className="text-sm font-semibold text-muted">Your teach-back</p>
          <h2 id="rep-h" className="mt-1 flex items-center gap-2 font-display text-3xl font-bold">
            <Icon className={report.verdict === "correct" ? "text-m-green" : report.verdict === "partial" ? "text-m-amber" : "text-m-gap"} aria-hidden />
            {report.verdict === "correct" ? "You could teach this" : report.verdict === "partial" ? "Nearly there" : "Not yet"}
          </h2>
          <p className="mt-2">{report.summary}</p>
          </div>
          <Classmate pose={VERDICT[report.verdict]} className="-mb-5 h-[150px] w-[96px] sm:-my-5 sm:h-[230px] sm:w-[150px]" />
        </section>
        {note && <WritesItDown page={{ nodeId, name: nodeName, ...note }} n={nodeName.length} href={persist ? "/app/medals#notebook" : "/try/medals#notebook"} />}
        <div className={`grid gap-4 ${report.good.length && report.skipped.length ? "sm:grid-cols-2" : ""}`}>
          {report.good.length > 0 && (
            <section className="card p-5"><h3 className="font-bold">What you got right</h3><ul className="mt-2 list-disc pl-5 grid gap-1">{report.good.map((g) => <li key={g}><MathText text={g} /></li>)}</ul></section>
          )}
          {report.skipped.length > 0 && (
            <section className="card p-5"><h3 className="font-bold">What you left out</h3><ul className="mt-2 list-disc pl-5 grid gap-1">{report.skipped.map((g) => <li key={g}><MathText text={g} /></li>)}</ul></section>
          )}
        </div>
        {report.wrong.length > 0 && (
          <section className="card p-5 border-2 border-m-gap/30">
            <h3 className="font-bold">To fix</h3>
            <ul className="mt-2 grid gap-3">
              {report.wrong.map((w) => (
                <li key={w.claim}><p className="line-through decoration-m-gap/60">{w.claim}</p><p className="font-semibold"><MathText text={w.fix} />{w.page ? <span className="text-muted font-normal"> (your notes, p. {w.page})</span> : null}</p></li>
              ))}
            </ul>
          </section>
        )}
        {unsure.length > 0 && (
          <section className="card p-5" aria-labelledby="unsure-h">
            <h3 id="unsure-h" className="font-bold">You said you weren&apos;t sure about {unsure.map((c) => c.name).join(", ")}</h3>
            <p className="mt-1 text-ink-2">{unsure.length === 1 ? "It's" : "They're"} on your map. A few quick questions will show whether there&apos;s a real gap.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {unsure.map((c) => (
                <TravelLink key={c.id} href={stepHref(mapId, { feature: "rootcause", nodeId: c.id }, null, base)} to={c.id} why={STEP_LABEL.rootcause} className="btn btn-soft btn-sm">Check {c.name}</TravelLink>
              ))}
            </div>
          </section>
        )}
        {onComplete ? (
          <button className="btn btn-primary justify-self-start" onClick={onComplete}>Continue</button>
        ) : (
          <StudyUpdate mastery={{ [nodeId]: nextMastery("untested", report.verdict) }}><NextStepBar mapId={mapId} step={step} nodeName={nodeName} target={target} note={step.feature === "flaw" ? "Can you catch mistakes others make with it?" : "Let's go over it once more."} /></StudyUpdate>
        )}
      </div>
    );
  }

  return (
    <div className="grid items-start gap-x-8 gap-y-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
      <SaveNotice retry={retry} />
      <div data-aster className="card grid min-h-56 content-start gap-3 p-5" aria-live="polite">
        {before.map((t, i) =>
          t.role === "student" ? (
            <p key={i} className="justify-self-end max-w-[85%] rounded-2xl rounded-tr-sm bg-indigo text-white px-4 py-3 whitespace-pre-wrap">{t.text}</p>
          ) : (
            <p key={i} className="max-w-[85%] justify-self-start rounded-2xl rounded-tl-sm bg-paper-2 px-4 py-2.5 text-ink-2"><span className="sr-only">Classmate, before: </span><MathText text={t.text} maths={maths} /></p>
          ),
        )}
        <div className="flex flex-col-reverse sm:flex-row sm:items-end">
          <Classmate pose={pose} className="h-[230px] w-[164px] shrink-0 sm:-ml-3 sm:h-[300px] sm:w-[212px]" />
          <div className="grid min-w-0 gap-1.5 max-sm:pl-5 sm:mb-[126px]">
            <Bubble text={asking} thinking={!!busy} maths={maths} topic={turns.length ? undefined : nodeName} className="!bg-paper-2" />
            {asker && !busy && <p className="pl-2 text-xs text-muted">Question written by {asker}. AI can be wrong.</p>}
            {busy && <div className="mt-2 pl-1"><AIWait compact phase={progress} label={busy === "report" ? "Writing your report…" : "Aster is thinking…"} /></div>}
          </div>
        </div>
        <div ref={endRef} />
      </div>
      <div className="grid gap-4 lg:sticky lg:top-6">
      {error && <p role="alert" className="rounded-xl bg-m-gap/10 text-bad px-4 py-3 font-semibold">{error}</p>}
      {error && persist && <StudyBackup mapId={mapId} nodeId={nodeId} mode="teachback" />}
      <form onSubmit={send} data-said={turns.filter((t) => t.role === "student").length} className="grid gap-2">
        <div className="flex items-end justify-between gap-2">
          <div className="grid gap-2 max-lg:pb-1">
            <label htmlFor="tb-input" className="font-semibold">Your explanation</label>
            <p className="text-xs leading-relaxed text-muted">
              {disclosure ?? (canReact && reacting ? "Aster reacts as you explain, so Adaption's AI reads along while you type." : `Your words go to ${adaption ? "Adaption's AI, or Google's," : "Google's AI"} when you press Send.`)}
              {!disclosure && " Leave out personal details."}
              {canReact && <> <button type="button" className="inline min-h-6 font-semibold text-indigo underline underline-offset-2" onClick={() => setReacting(!reacting)}>{reacting ? "Don't react while I type" : "React while I type"}</button></>}
            </p>
          </div>
          {/* A phone's keyboard hides him, so while someone types he looks over the top of the box. */}
          <div className="peek -mb-2 lg:hidden" aria-hidden><Classmate version="small" pose={pose} className="h-[156px] w-[100px]" /></div>
        </div>
        <textarea id="tb-input" className="field min-h-40" value={value} onChange={(e) => setDraft(e.target.value)} placeholder="Explain it in your own words…" readOnly={speech.listening} maxLength={2000} />
        <p role="status" className="min-h-6 text-sm font-medium text-ink-2">{glance && FACE[glance]}</p>
        <div className="flex flex-wrap gap-2">
          {speech.supported && (
            <button type="button" className={`btn ${speech.listening ? "bg-m-gap text-white" : "btn-soft"}`} onClick={() => (speech.listening ? (setDraft(speech.transcript), speech.stop()) : speech.start())} aria-pressed={speech.listening}>
              <span className="icon-swap" aria-hidden>
                <Mic size={18} className="pop-icon" data-off={speech.listening || undefined} />
                <MicOff size={18} className="pop-icon" data-off={!speech.listening || undefined} />
              </span>{" "}
              {speech.listening ? "Stop" : "Speak"}
            </button>
          )}
          <button data-guide="send" className="btn btn-primary" disabled={!!busy || !value.trim()}><Send size={18} aria-hidden /> Send</button>
          {canFinish(turns) && <button type="button" data-guide="finish" className="btn btn-ghost ml-auto" disabled={!!busy} onClick={() => finish(turns)}>Finish and get feedback</button>}
        </div>
      </form>
      </div>
    </div>
  );
}
