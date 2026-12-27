"use client";

import { demoGraph } from "@/lib/demo/calculus";
import { classmateGlance, classmateReport, classmateTurn } from "@/lib/demo/classmate";
import { gradeSample, sampleRound } from "@/lib/demo/flaws";
import { proven, type SampleSession } from "@/lib/demo/session";
import { retestDiagnostic, sampleDiagnostic, sampleLesson } from "@/lib/demo/try";
import { TRY_BASE, type FlowFeature } from "@/lib/flow";
import { travelReason, travelRoute } from "@/lib/graph/route";
import { unlocks } from "@/lib/graph/unlock";
import type { Mastery } from "@/lib/graph/types";
import { journey } from "@/lib/journey";
import { MASTERY_LABEL } from "@/lib/mastery";
import { FindTheFlaw } from "@/components/learn/FindTheFlaw";
import { LearnHeader } from "@/components/learn/LearnHeader";
import { LessonView } from "@/components/learn/LessonView";
import { MasteredMoment } from "@/components/learn/MasteredMoment";
import { NextStepBar } from "@/components/learn/NextStepBar";
import { RootCauseRunner } from "@/components/learn/RootCauseRunner";
import { TeachBack } from "@/components/learn/TeachBack";
import { MedalEarned } from "@/components/awards/MedalEarned";
import { StarGlyph } from "@/components/map/StarGlyph";
import { Arrived } from "@/components/travel/Arrived";
import { StudyProvider } from "@/components/travel/StudyProvider";
import { JourneyCard } from "./JourneyCard";
import { useSample } from "./SampleProvider";

const SAMPLE = "sample", TITLE = "Differential calculus";
const name = (id: string) => demoGraph.nodes.find((n) => n.id === id)?.name ?? id;
/** A concept's name as it reads mid-sentence: "fractions", "the derivative", "the chain rule". */
const phrase = (id: string) => {
  const n = name(id), lower = n[0].toLowerCase() + n.slice(1);
  return /\brule$/i.test(n) ? `the ${lower}` : lower;
};
const concepts = demoGraph.nodes.map((n) => ({ id: n.id, name: n.name }));

const loadFirst = async (_map: string, id: string) => sampleDiagnostic(id);
const loadRetest = async (_map: string, id: string) => retestDiagnostic(id);
const loadLesson = async (_map: string, id: string) => sampleLesson(id);
/** Long enough to read as a reply, short enough not to wait for. */
const think = () => new Promise((r) => setTimeout(r, 450));

export type SampleFeature = Exclude<FlowFeature, "review-scheduled">;

/** One screen of the sample loop. The same components as the app, fed from the hand-written bank. */
export function SampleStep({ feature, node, target }: { feature: SampleFeature; node: string; target: string | null }) {
  const { session, ready, send } = useSample();
  const m = session.mastery[node] ?? "untested";
  const to = target && target !== node ? target : null;
  const focus = session.found?.focus;
  const why = to ? travelReason(travelRoute(demoGraph, to, node), name)
    : feature === "retest" && focus && focus !== node && session.mastery[focus] === "green" ? `${name(focus)} is in place now. These are new questions.` : null;
  const status = ready ? <><StarGlyph state={m} /> {MASTERY_LABEL[m]}</> : null;

  return (
    <StudyProvider mapId={SAMPLE} graph={demoGraph} mastery={session.mastery} current={node} base={TRY_BASE}>
      <LearnHeader
        mapId={SAMPLE} base={TRY_BASE} mapTitle={TITLE} step={feature} targetName={to ? name(to) : null}
        title={feature === "rootcause" ? `Why ${name(node)} isn't clicking` : feature === "retest" ? `Back to ${name(node)}` : name(node)}
        status={feature === "rootcause" ? null : status} why={why}
      />
      <div className="learn-x squared min-h-[50svh] pb-12 pt-6 md:pt-8">
        {ready && (
          <>
            <Arrived at={`${feature}:${node}`} />
            <Screen key={`${feature}:${node}`} feature={feature} node={node} target={to} session={session} send={send} />
          </>
        )}
      </div>
    </StudyProvider>
  );
}

function Screen({ feature, node, target, session, send }: { feature: SampleFeature; node: string; target: string | null; session: SampleSession; send: ReturnType<typeof useSample>["send"] }) {
  if (feature === "lesson")
    return <LessonView mapId={SAMPLE} nodeId={node} nodeName={name(node)} target={target} load={loadLesson} persist={false} onChecked={(checks) => send({ type: "lesson", nodeId: node, checks })} />;

  if (feature === "teachback")
    return (
      <TeachBack
        mapId={SAMPLE} nodeId={node} nodeName={name(node)} target={target} concepts={concepts} persist={false}
        disclosure="In this sample Aster follows a script and listens for the key ideas. Your words stay in this tab."
        look={async (soFar, turns) => classmateGlance(node, turns, soFar)}
        call={async ({ turns, finish }) => {
          await think();
          return finish ? { report: classmateReport(node, turns) } : classmateTurn(node, turns);
        }}
        // An explanation the script heard nothing in, right or wrong, is not evidence of anything.
        onReport={(r, note) => (r.good.length || r.wrong.length) && send({ type: "taught", nodeId: node, verdict: r.verdict, note })}
      />
    );

  if (feature === "flaw") {
    const opens = unlocks(demoGraph, node, session.mastery).map(name);
    return (
      <FindTheFlaw
        mapId={SAMPLE} nodeId={node} nodeName={name(node)} target={target} targetName={target ? name(target) : null} opens={opens} persist={false}
        api={{ create: async () => sampleRound(node), grade: async (_round, picked) => gradeSample(node, picked) }}
        onGraded={(passed) => send({ type: "flaw", nodeId: node, passed })}
      />
    );
  }
  return <Diagnosis node={node} retest={feature === "retest"} session={session} send={send} />;
}

function Diagnosis({ node, retest, session, send }: { node: string; retest: boolean; session: SampleSession; send: ReturnType<typeof useSample>["send"] }) {
  const found = session.found, done = found ? session.lessons[found.focus] : undefined;
  // A retest tells the whole story only when this sitting has one: a diagnosis of this concept, then a lesson.
  const story = retest && found && done && session.target === node ? { found, lesson: done } : null;
  return (
    <RootCauseRunner
      sample mapId={SAMPLE} subjectId="" graph={demoGraph} mastery={session.mastery} recentGreen={proven(session)} initialTarget={node}
      loadQuestions={retest ? loadRetest : loadFirst} persist={false} allowRestart={false}
      onResult={(nodeId, result) => send({ type: "result", nodeId, result })}
      onFinish={(r) => {
        if (retest) send({ type: "retested", target: node });
        else send({ type: "diagnosed", target: r.target, found: r.kind === "clear" || !r.focus ? null : { kind: r.kind, focus: r.focus, why: r.why } });
      }}
      summary={story ? ({ state, attempts, mastery }) => <Story node={node} story={story} session={session} run={{ attempts, results: state.results, root: state.root }} mastery={mastery} /> : undefined}
    />
  );
}

type Run = Parameters<typeof journey>[0]["retest"];
/** The end of the loop: before, practised, after, built from their own answers, and the one thing to do next. */
function Story({ node, story, session, run, mastery }: { node: string; story: { found: NonNullable<SampleSession["found"]>; lesson: SampleSession["lessons"][string] }; session: SampleSession; run: Run; mastery: Record<string, Mastery> }) {
  const { found, lesson } = story, focus = found.focus;
  const j = journey({ target: node, found, lesson: lesson.checks, retest: run, round: session.retests[node] ?? 1, lessonRound: lesson.times }, name, phrase);
  const also = [
    session.taught[focus] === "correct" ? `You explained ${phrase(focus)} back in your own words.` : null,
    session.flaws[focus] ? `You caught the mistake in a classmate's work on ${phrase(focus)}.` : null,
  ].filter((x) => x !== null);
  return (
    <div className="grid gap-4">
      <JourneyCard
        j={j} also={also}
        success={j.verdict === "fixed" && found.kind === "gap" ? <MasteredMoment nodeName={name(focus)} opens={unlocks(demoGraph, focus, mastery).map(name)} target={focus !== node ? name(node) : null} retested /> : null}
        medal={<MedalEarned graph={demoGraph} mastery={mastery} gained={node} subject={TITLE.toLowerCase()} icon="calculator" />}
      />
      {j.next
        ? <NextStepBar mapId={SAMPLE} step={{ feature: "lesson", nodeId: j.next }} nodeName={name(j.next)} target={node} note="A short lesson, then two quick checks." />
        : <NextStepBar mapId={SAMPLE} step={{ feature: "review-scheduled", nodeId: focus }} nodeName={TITLE} note="See what changed, and what is within reach now." />}
    </div>
  );
}
