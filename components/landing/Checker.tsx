"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import { Check, Minus, X } from "lucide-react";
import { Frac } from "@/components/ui/Frac";
import { MathText } from "@/components/ui/MathText";
import { rounds, score, TEST } from "@/lib/demo/checker";
import { setMaths } from "@/lib/maths";

const chemistry = (text: string) => text.replace(/([HO])2/g, "$1₂");

function Answer({ text }: { text: string }) {
  const value = setMaths(chemistry(text).replace("2sqrt", "2√").replace(" \u2014 there", ". There"));
  // MathText leaves fractions with a square root in the denominator alone.
  if (value.includes("√") && value.includes("/")) {
    const [fraction, factor] = value.split(" × ");
    const [n, d] = fraction.split("/");
    return <><Frac n={n} d={d} />{factor && ` × ${factor}`}</>;
  }
  return <MathText text={value} maths />;
}

function Paper({ index, place, stamped }: { index: number; place: number; stamped: boolean }) {
  const round = rounds[index];
  return (
    <div className="chk-sheet" data-place={place} data-broken={round.broken} aria-hidden={place !== 0} id={place === 0 ? "chk-question" : undefined}>
      <div className="chk-label"><span>Written by an AI</span><span>{index + 1} of {rounds.length}</span></div>
      <p className="chk-prompt"><MathText text={setMaths(chemistry(round.prompt))} /></p>
      <ol className="chk-options" type="A" data-short={round.options.every((o) => o.length < 6) || undefined}>
        {round.options.map((option) => (
          <li key={option} data-marked={option === round.marked || undefined}><Answer text={option} /></li>
        ))}
      </ol>
      {stamped && <strong className="chk-stamp">{round.broken ? "Thrown out" : "Double-checked"}</strong>}
    </div>
  );
}

/** Uncover each word in reading order, wherever the lines wrap. */
function Working({ text }: { text: string }) {
  const ms = 820 / text.length;
  return (
    <p className="chk-work">
      {Array.from(chemistry(text).matchAll(/\S+/g), ({ 0: word, index }) => (
        <Fragment key={index}>
          {index > 0 && " "}
          <span style={{ animationDelay: `${260 + index * ms}ms`, animationDuration: `${word.length * ms}ms` }}>{word}</span>
        </Fragment>
      ))}
    </p>
  );
}

function Marks({ matches }: { matches: boolean[] }) {
  return (
    <div className="chk-marks" role="img" aria-label={`${matches.length} of ${rounds.length} answered. Agreed on ${score(matches)}.`}>
      {rounds.map((round, i) => {
        const Mark = i >= matches.length ? Minus : matches[i] ? Check : X;
        return <Mark key={round.prompt} size={20} strokeWidth={3} data-match={matches[i]} aria-hidden />;
      })}
    </div>
  );
}

export function Checker() {
  const [index, setIndex] = useState(0);
  const [matches, setMatches] = useState<boolean[]>([]);
  const round = rounds[index], answered = matches.length > index;
  const desk = useRef<HTMLDivElement>(null);
  const action = useRef<HTMLButtonElement>(null), result = useRef<HTMLHeadingElement>(null);
  const started = useRef(false);

  useEffect(() => {
    if (!started.current) return;
    // On a phone the next question can be above the buttons, off screen.
    if (round && !answered) desk.current?.scrollIntoView({ block: "nearest" });
    (result.current ?? action.current)?.focus();
  }, [round, answered]);

  function choose(yes: boolean) {
    started.current = true;
    setMatches([...matches, yes !== round.broken]);
  }

  function replay() {
    setMatches([]);
    setIndex(0);
  }

  return (
    <div className="chk-desk" ref={desk}>
      <div className="chk-pile">
        {/* Keep the last sheet just long enough to slide off the next one. */}
        {rounds.map((r, i) => i >= index - 1 && i <= index + 2 && (
          <Paper key={r.prompt} index={i} place={i - index} stamped={i < matches.length} />
        ))}
        {!round && (
          <div className="chk-sheet chk-result">
            <Marks matches={matches} />
            <h3 ref={result} tabIndex={-1}>You agreed with the checker on {score(matches)} of {rounds.length}.</h3>
          </div>
        )}
      </div>
      <div className="chk-side">
        {round && <Marks matches={matches} />}
        {round && !answered && (
          <>
            <p className="chk-title" id="chk-ask">It marked <strong><Answer text={round.marked} /></strong> as right. Do you agree?</p>
            <div className="chk-actions">
              <button type="button" className="btn chk-choice" ref={action} aria-describedby="chk-question chk-ask" onClick={() => choose(true)}>Yes, it&apos;s right</button>
              <button type="button" className="btn chk-choice" onClick={() => choose(false)}>No, something&apos;s off</button>
            </div>
          </>
        )}
        <div aria-live="polite" aria-atomic="true">
          {answered && (
            <>
              <p className="chk-title">{matches[index] ? "Same as the checker." : "The checker disagrees."}</p>
              <p className="chk-note">The second AI, without seeing the answer:</p>
              <Working text={round.working} />
              {round.broken && <p>{chemistry(round.reason)}</p>}
            </>
          )}
        </div>
        {answered && (
          <button type="button" className="btn chk-next" ref={action} onClick={() => setIndex(index + 1)}>
            {index + 1 === rounds.length ? "See how you did" : "Next question"}
          </button>
        )}
        {!round && (
          <>
            <p className="chk-title">Three AIs wrote {TEST.questions} questions for us. {TEST.broken} had a bad answer key. {TEST.thrownOut} of those were thrown out, and not one good question was.</p>
            <div className="chk-actions">
              <a href="https://github.com/Ishaan377/asteria/blob/main/docs/ADAPTION.md">How we tested it</a>
              <button type="button" className="btn chk-next" onClick={replay}>Play again</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
