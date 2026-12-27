"use client";

import { useId, useState } from "react";
import { BadgeCheck, Check, X } from "lucide-react";
import type { MCQ } from "@/lib/rootcause/mcq";
import type { Confidence } from "@/lib/rootcause/engine";
import { MathText } from "@/components/ui/MathText";
import { figureFor, looksMath } from "@/lib/maths";
import { AnswerFigure } from "./Figure";

export type QuestionResult = { correct: boolean; confidence: Confidence; chosen: MCQ["options"][number] };

const CONF: { id: Confidence; label: string; hint: string }[] = [
  { id: "sure", label: "Sure", hint: "I know this" },
  { id: "unsure", label: "Not sure", hint: "I think so" },
  { id: "guess", label: "Guessing", hint: "No idea" },
];

/**
 * One multiple-choice question. The student picks an answer and says how sure they are,
 * then sees whether it was right and why, and continues.
 */
export function QuestionCard({
  question,
  label,
  askConfidence = true,
  revealAnswer = true,
  onDone,
}: {
  question: MCQ;
  label?: string;
  askConfidence?: boolean;
  revealAnswer?: boolean;
  onDone: (r: QuestionResult) => void;
}) {
  const id = useId();
  const [pick, setPick] = useState<number | null>(null);
  const [conf, setConf] = useState<Confidence | null>(askConfidence ? null : "unsure");
  const [submitted, setSubmitted] = useState(false);
  const chosen = pick === null ? null : question.options[pick];
  const maths = looksMath(question.prompt, question.explanation), figure = submitted && chosen ? figureFor(question, chosen.text) : null;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!chosen || !conf) return;
    if (!revealAnswer) {
      onDone({ correct: chosen.correct, confidence: conf, chosen });
      return;
    }
    setSubmitted(true);
  }

  return (
    <form onSubmit={submit} data-ask={question.prompt} className="card panel-enter p-5 sm:p-7 grid gap-5">
      {(label || question.checked) && (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm font-semibold text-muted">
          {label && <p>{label}</p>}
          {question.checked && <p className="flex items-center gap-1.5 font-medium" title="A second AI worked this out without seeing the answer, and got the same one."><BadgeCheck size={16} className="text-indigo" aria-hidden /> Answer double-checked</p>}
        </div>
      )}
      <fieldset className="grid gap-2.5" disabled={submitted}>
        <legend className="font-display text-[clamp(20px,2.4vw,26px)] font-bold leading-tight mb-3 whitespace-pre-line"><MathText text={question.prompt} maths={maths} /></legend>
        {question.options.map((o, i) => {
          const state = submitted ? (o.correct ? "right" : i === pick ? "wrong" : "idle") : pick === i ? "picked" : "idle";
          return (
            <label
              key={i} data-guide="option" data-text={o.text}
              className={`flex items-center gap-3 min-h-13 rounded-2xl border-2 px-4 py-2.5 cursor-pointer transition-colors has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-indigo ${
                state === "right" ? "border-m-green bg-m-green/15" : state === "wrong" ? "border-m-gap bg-m-gap/10" : state === "picked" ? "border-indigo bg-indigo/10" : "border-line bg-paper hover:border-ink/50"
              }`}
            >
              <input type="radio" name={`${id}-opt`} value={i} aria-label={`${String.fromCharCode(65 + i)}: ${o.text}`} className="sr-only" checked={pick === i} onChange={() => setPick(i)} />
              <span className={`grid place-items-center size-7 shrink-0 rounded-full border-2 text-sm font-bold ${pick === i ? "bg-indigo text-white border-indigo" : "border-line"}`} aria-hidden>
                {String.fromCharCode(65 + i)}
              </span>
              <span className="flex-1 whitespace-pre-line text-lg"><MathText text={o.text} maths={maths} /></span>
              {state === "right" && <Check className="text-m-green" aria-label="Correct answer" />}
              {state === "wrong" && <X className="text-m-gap" aria-label="Your answer, incorrect" />}
            </label>
          );
        })}
      </fieldset>

      {askConfidence && !submitted && (
        <fieldset className="grid gap-2">
          <legend className="font-semibold mb-1.5">How sure are you?</legend>
          <div className="grid grid-cols-3 gap-2">
            {CONF.map((c) => (
              <label key={c.id} data-guide={c.id} className="cursor-pointer">
                <input type="radio" name={`${id}-conf`} value={c.id} aria-label={`${c.label}: ${c.hint}`} className="peer sr-only" checked={conf === c.id} onChange={() => setConf(c.id)} />
                <span className="grid min-h-13 place-items-center rounded-2xl border-2 border-line bg-paper px-2 py-1.5 text-center peer-checked:border-indigo peer-checked:bg-indigo peer-checked:text-white peer-focus-visible:outline-3 peer-focus-visible:outline-indigo">
                  <span className="font-bold">{c.label}</span>
                  <span className="text-xs opacity-75">{c.hint}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

      {submitted && chosen && (
        <div role="status" className={`rounded-2xl p-4 sm:p-5 ${chosen.correct ? "bg-m-green/15" : "bg-m-gap/10"} ${figure ? "grid items-center gap-x-8 gap-y-5 sm:grid-cols-2" : ""}`}>
          <div>
          <p className="font-bold">{chosen.correct ? (conf === "guess" ? "Right, but you were guessing, so let's make sure." : "Right.") : "Not quite."}</p>
          {!chosen.correct && chosen.misconception && <p className="mt-1">The mix-up behind it: <em><MathText text={chosen.misconception} maths={maths} /></em></p>}
          <p className="mt-2 text-ink-2"><MathText text={question.explanation} maths={maths} /></p>
          </div>
          {figure && <AnswerFigure figure={figure} />}
        </div>
      )}

      {submitted ? (
        <button type="button" data-guide="continue" className="btn btn-primary" autoFocus onClick={() => chosen && conf && onDone({ correct: chosen.correct, confidence: conf, chosen })}>
          Continue
        </button>
      ) : (
        <button data-guide="check" className="btn btn-primary" disabled={pick === null || !conf}>
          {pick === null ? "Pick an answer" : !conf ? "Say how sure you are" : "Check my answer"}
        </button>
      )}
    </form>
  );
}
