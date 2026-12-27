import { retestDiagnostic, sampleDiagnostic, sampleLesson } from "./try";

/** The five things a student does, in the order the guided run does them. */
export const STAGES = ["Find the weak step", "Fix it", "Teach it back", "Spot the mistake", "Try again"] as const;

/** What the guided run answers, and why. It plays the student from the landing page, who can do slope but not fractions. */
export const PICKS: { prompt: string; pick: string; why: string }[] = [
  { prompt: sampleDiagnostic("slope").main.prompt, pick: "3/8", why: "It starts at the top, with the topic you're stuck on. This student gets as far as 6/8, then halves only the top." },
  { prompt: sampleDiagnostic("slope").followUp.prompt, pick: "−6", why: "Same topic, new numbers, in case that was just a slip. This student gets stuck on dividing again." },
  { prompt: sampleDiagnostic("fractions").main.prompt, pick: "3/8", why: "Most apps would send you back to slope now. Asteria goes one step down, to what slope rests on: fractions." },
  { prompt: sampleDiagnostic("fractions").followUp.prompt, pick: "5/4", why: "Halving only the top, again. So this step really is weak." },
  { prompt: sampleDiagnostic("graphs").main.prompt, pick: "It increases by 8", why: "Slope rests on other things too, so it checks those. This student reads graphs well: pick the right answer." },
  { prompt: sampleDiagnostic("algebra").main.prompt, pick: "x = (y − 6)/3", why: "The last step under slope. Right again, so this one is strong." },
  { prompt: sampleLesson("fractions").check[0].prompt, pick: "3/4", why: "Two quick checks, to see if it went in. Pick the right answer." },
  { prompt: sampleLesson("fractions").check[1].prompt, pick: "2/5", why: "One more." },
  { prompt: retestDiagnostic("slope").main.prompt, pick: "2/3", why: "Slope again, with new numbers. This time 4/6 is no problem." },
];
/** The step with the mistake in the sample's homework on fractions. */
export const FLAWED = "s4";
export const WRONG = "To simplify a fraction you only divide the top by a number.", RIGHT = "Oh, no. You divide both the top and the bottom by the same number, and it stays the same amount.";

export type Move = {
  /** Changes when there is something new to do. */
  key: string;
  /** Which of the five stages this belongs to, from 0. */
  stage: number;
  /** What to press, or null when there is nothing left to press. */
  el: HTMLElement | null;
  /** What to do, in as few words as possible. */
  title: string;
  /** Why, in one or two short sentences. */
  why: string;
  /** Does the step for them. Left out, the thing is simply pressed. */
  act?: "answer" | "type-wrong" | "type-right" | "restart";
  /** Something worth watching while they do it: it stays bright, and the card keeps off it. */
  watch?: HTMLElement | null;
  end?: boolean;
};

const label = (el: Element | null) => el?.textContent?.replace(/\s+/g, " ").trim() ?? "";

/** What to do next, read from the page itself. So it still makes sense after a detour, a reload or a different answer. */
export function nextMove(doc: Document, path: string, retest: boolean): Move | null {
  const $ = (name: string, more = "") => doc.querySelector<HTMLElement>(`[data-guide="${name}"]${more}`), on = path.replace(/^\/try\/?/, "") || "start", go = $("go");
  const stage = retest ? 4 : ({ start: 0, rootcause: 0, lesson: 1, teachback: 2, flaw: 3 } as Record<string, number>)[on] ?? 4;
  const move = (key: string, el: HTMLElement | null, title: string, why: string, act?: Move["act"]): Move => ({ key: `${on}${retest ? "-again" : ""}:${key}`, stage, el, title, why, act });

  if (on === "start") {
    const el = $("start");
    return el && move("start", el, `Press “${label(el)}”`, "You're a student who keeps getting slope wrong. Most people would think they didn't study slope enough. Let's see if that's true.");
  }
  if (on === "map") return { ...move("end", null, "And that's Asteria", "Slope was never the problem. A step below it was weak, and nobody had noticed. Now it's fixed, and slope works too. Want to see what's under your own topic?"), end: true };

  const ask = doc.querySelector<HTMLFormElement>("form[data-ask]");
  if (ask) {
    const next = $("continue");
    if (next) return move(`next:${ask.dataset.ask}`, next, "Press Continue", "That's right.");
    const known = PICKS.find((p) => p.prompt === ask.dataset.ask), options = [...ask.querySelectorAll<HTMLElement>('[data-guide="option"]')], chosen = options.find((o) => o.querySelector("input")?.checked), sure = $("sure"), why = known?.why ?? "Pick the answer you think is right.";
    if (!chosen) {
      const el = options.find((o) => o.dataset.text === known?.pick) ?? options[0];
      return move(`pick:${ask.dataset.ask}`, el, `Pick ${!known ? "an answer" : /^\w.* /.test(known.pick) ? `“${known.pick}”` : known.pick}`, why, "answer");
    }
    if (sure && !ask.querySelector('[name$="-conf"]:checked')) return move(`sure:${ask.dataset.ask}`, sure, "Press Sure", "Being sure and wrong matters most. Those are the mistakes nobody goes back to check.", "answer");
    return move(`check:${ask.dataset.ask}`, $("check"), "Press Check my answer", stage === 0 ? "It won't say right or wrong yet. It only uses the answer to choose its next question." : "Let's see.", "answer");
  }

  if (on === "rootcause") {
    if (retest && go) return move("go", go, "Press Go", "Right this time. And you never studied slope: you fixed the step below it.");
    if (go && doc.getElementById("root-h")) return move("go", go, "Press Go", "There it is. The trouble starts in fractions, one step below slope. A week of studying slope wouldn't have helped.");
    return doc.getElementById("root-h") ? move("none", null, "Nothing to find this time", "Those answers were right, so there was no weak step. Start again, and pick the ones I ring.", "restart") : null;
  }
  if (on === "lesson") {
    const top = $("top"), bottom = $("bottom"), ready = $("ready"), watch = top?.parentElement?.parentElement, pressed = (el: HTMLElement | null) => el?.getAttribute("aria-pressed") === "true";
    if (go) return move("go", go, "Press Go", "Reading it isn't the same as knowing it. Next, you explain it to someone.");
    if (top && !pressed(top) && !pressed(bottom)) return { ...move("top", top, `Press “${label(top)}”`, "A short lesson, only on the weak step. First make the mistake on purpose, and watch the bar."), watch };
    if (bottom && !(pressed(top) && pressed(bottom))) { const el = pressed(top) ? bottom : top!; return { ...move("bottom", el, `Now press “${label(el)}”`, "A different length, so it isn't the same amount any more. That's exactly what went wrong."), watch }; }
    return ready && move("ready", ready, "Press “I’m ready”", "Same length again. Do the same to the top and the bottom, and nothing changes. That's the whole idea.");
  }
  if (on === "teachback") {
    const watch = doc.querySelector<HTMLElement>("[data-aster]"), form = doc.querySelector<HTMLElement>("form[data-said]"), box = doc.getElementById("tb-input") as HTMLTextAreaElement | null, said = Number(form?.dataset.said ?? 0), typed = (box?.value.trim().length ?? 0) > 8;
    if (go) return move("go", go, "Press Go", "He wrote it down in your words. It's yours to read the night before the test.");
    if (!form || !box) return null;
    if (typed) return { ...move(`send:${said}`, $("send"), "Press Send", said ? "He's got it, and you haven't even sent it yet." : "Look at him: he's lost, because that isn't true. He noticed while you were typing."), watch };
    if (said === 0) return { ...move("wrong", box, "First, get it wrong", "This is Aster. He missed class, so you teach him. Watch his face while you type.", "type-wrong"), watch };
    return { ...(said === 1 ? move("right", box, "Now put it right", "He asks about the bit that didn't make sense. That's how you find the holes in what you know.", "type-right") : move("finish", $("finish"), "Press Finish and get feedback", "If you can teach it, you know it.")), watch };
  }
  if (on === "flaw") {
    const step = $("flaw-step", `[data-step="${FLAWED}"]`), check = $("flaw-check");
    if (go) return move("go", go, "Press Go", "The weak step is strong now. So back up to slope, where you got stuck.");
    if (step && step.getAttribute("aria-pressed") !== "true") return move("step", step, "Tap the step that's wrong", "Someone else's homework, with one mistake in it. You'll know this one.");
    return check && move("check", check, `Press “${label(check)}”`, "Seeing it in someone else's work means you won't do it in yours.");
  }
  return null;
}
