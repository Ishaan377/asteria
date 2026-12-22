"use client";

import { useRef } from "react";
import { StarGlyph } from "@/components/map/StarGlyph";
import { motionOK } from "@/components/ui/motion-client";
import { PARTS, pose, poseVars, STILL, type Pose } from "./stack-pose";
import { useProgress } from "./useProgress";

/** From the bottom up: what the chain rule really rests on, in the sample course's own order. */
const LAYERS = [
  { name: "Fractions", art: <><circle cx="50" cy="50" r="30" />{Array.from({ length: 4 }, (_, i) => <path key={i} d={`M${(50 + 30 * Math.cos((i * Math.PI) / 4)).toFixed(1)} ${(50 + 30 * Math.sin((i * Math.PI) / 4)).toFixed(1)}L${(50 - 30 * Math.cos((i * Math.PI) / 4)).toFixed(1)} ${(50 - 30 * Math.sin((i * Math.PI) / 4)).toFixed(1)}`} />)}</> },
  { name: "Slope", art: <><path d="M20 74H78V34Z" /><path d="M70 74V66H78" /></> },
  { name: "Rate of change", art: <><path d="M20 76H82" /><path d="M30 76V62M46 76V52M62 76V38M78 76V20" strokeWidth="6" /></> },
  { name: "Secant lines", art: <><path d="M18 74C40 72 58 58 80 20" /><path d="M20 82L88 26" strokeDasharray="5 5" /><circle cx="39" cy="67" r="3.5" /><circle cx="71" cy="39" r="3.5" /></> },
  { name: "Tangent lines", art: <><circle cx="42" cy="56" r="24" /><path d="M36 14L86 64" /><circle cx="59" cy="38" r="3.5" /></> },
  { name: "The derivative", art: <><path d="M18 78C34 20 52 20 60 46S78 74 86 60" /><path d="M20 30H64" strokeDasharray="5 5" /><circle cx="42" cy="30" r="3.5" /></> },
  { name: "Chain rule", art: <><rect x="16" y="36" width="40" height="28" rx="14" /><rect x="44" y="36" width="40" height="28" rx="14" /></> },
];
const SAYS = [
  "This is the chain rule. It looks like one thing to learn.",
  "It's seven things, each resting on the one below.",
  "Fractions is missing. So everything above it wobbles, however hard you practise the top.",
  "Fix the bottom one first, and each layer above it can settle.",
  "Now the chain rule holds.",
];

/** The object itself, before anything moves it. `still` fixes it at one moment, for a poster. */
export function StackObject({ still }: { still?: Pose }) {
  const at = (i: number) => (still ? (poseVars(still.layers[i]) as React.CSSProperties) : undefined);
  return (
    <div className="stack" style={still ? ({ "--open": still.open } as React.CSSProperties) : undefined} aria-hidden>
      <div className="stack-iso">
        {LAYERS.map((l, i) => (
          <div key={l.name} data-layer={i} style={at(i)} className={`plate ${i ? "" : "plate-gap"}`}>
            <svg viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">{l.art}</svg>
          </div>
        ))}
      </div>
      {LAYERS.map((l, i) => (
        <p key={l.name} data-layer={i} style={at(i)} className="plate-name"><span className="plate-line" />{l.name}{i === 0 && <span className="plate-state"><StarGlyph state="gap" tone="sky" size={18} /> missing</span>}</p>
      ))}
    </div>
  );
}

/** The idea of the product as an object: scrolling lifts one topic apart until the missing layer shows. */
export function Stack() {
  const step = useRef(-1);
  const scene = useProgress<HTMLElement>((p, el) => {
    // Without motion the scene is one still: open, with the gap showing.
    const at = motionOK() ? p : STILL, stage = el.querySelector<HTMLElement>(".stack")!;
    // As far apart as the screen allows: the height of the stage, less the top plate itself.
    const now = pose(at, (stage.clientHeight - stage.querySelector<HTMLElement>(".stack-iso")!.offsetWidth * 0.68) / 5.5);
    stage.style.setProperty("--open", now.open.toFixed(3));
    stage.querySelectorAll<HTMLElement>("[data-layer]").forEach((plate) => {
      for (const [k, v] of Object.entries(poseVars(now.layers[Number(plate.dataset.layer)]))) plate.style.setProperty(k, v);
    });
    // It turns a little the whole way through, so there is always something moving under the wheel.
    stage.style.setProperty("--spin", motionOK() ? `${((at - 0.5) * 16).toFixed(2)}deg` : "0deg");
    const says = Math.min(PARTS - 1, Math.floor(at * PARTS));
    if (says !== step.current) {
      step.current = says;
      el.querySelectorAll("[data-say]").forEach((s, i) => s.toggleAttribute("data-now", i === says));
    }
  });

  return (
    <section ref={scene} className="stack-scene on-night bg-night" aria-labelledby="stack-h">
      <div className="stack-stage">
        <div className="stack-words">
          <h2 id="stack-h" className="sr-only">What a hard topic is made of</h2>
          <ol>{SAYS.map((s, i) => <li key={s} data-say data-now={i === 0 ? "" : undefined}>{s}</li>)}</ol>
        </div>
        <StackObject />
      </div>
    </section>
  );
}
