import { describe, expect, it } from "vitest";
import { TeachReportSchema } from "@/lib/ai/schemas";
import type { Turn } from "@/lib/teachback";
import { demoGraph } from "./calculus";
import { classmateGlance, classmateReply, classmateReport, demoClassmate } from "./classmate";

/** For every concept: a sound explanation, one with a usual mix-up, and one that puts the mix-up right. */
const SAID: Record<string, { sound: string; mixup: string; tag: string; mend: string }> = {
  fractions: { sound: "You find a number that goes into both and divide the top and the bottom by it. It's still the same amount, just written with smaller numbers.", mixup: "To simplify you only divide the top by 2.", tag: "halve-one-part", mend: "Oh wait, you have to divide both the top and the bottom by the same number." },
  algebra: { sound: "You do the same thing to both sides, and you undo the steps in reverse order until x is on its own.", mixup: "You just move the 6 across to the other side.", tag: "sign-across", mend: "Actually you subtract 6 from both sides." },
  functions: { sound: "It's a rule. You put a number in and get exactly one output.", mixup: "f(3) means f times 3.", tag: "f-as-multiply", mend: "No, it means put 3 into the rule." },
  graphs: { sound: "Across is the input x and up is the output y. If the line goes up as you move right, the output is increasing.", mixup: "If a distance graph is flat it means steady speed.", tag: "flat-is-steady", mend: "Flat means they are not moving." },
  slope: { sound: "It's rise over run, so how steep the line is: how far up you go for each step across.", mixup: "Slope is the run over the rise.", tag: "run-over-rise", mend: "Sorry, it's rise over run." },
  "rate-of-change": { sound: "It's how fast something changes compared with something else, like 60 km per hour.", mixup: "It's the total amount something changed.", tag: "rate-amount", mend: "You divide the change by the time it took." },
  limits: { sound: "It's the value the function approaches as x gets close to a point, even if the function isn't defined there.", mixup: "The limit is the x value you are going to.", tag: "limit-is-x", mend: "It's what the output gets close to." },
  secant: { sound: "A line through two points on the curve. Its slope is the average rate of change between them.", mixup: "It's a line that touches the curve once.", tag: "secant-touches-once", mend: "No, it goes through two points." },
  tangent: { sound: "It just touches the curve at one point and has the same slope as the curve there.", mixup: "It's a line that can never cross the curve again anywhere.", tag: "tangent-once-anywhere", mend: "Well, it can meet it somewhere else." },
  derivative: { sound: "It's the slope of the curve at an exact point, so the rate of change at that instant.", mixup: "It's the height of the graph at a point.", tag: "deriv-value", mend: "I mean how fast the height is changing." },
  "power-rule": { sound: "You bring the power down in front and then subtract one from the power.", mixup: "You bring the power down and the power stays the same.", tag: "keep-power", mend: "The power goes down, it's one less." },
  "product-rule": { sound: "Derivative of the first times the second, plus the first times the derivative of the second.", mixup: "You multiply the derivatives.", tag: "product-of-derivs", mend: "You keep the other one as it is and add the two pieces." },
  composition: { sound: "The output of the inside function becomes the input of the outside one, so you do the inner one first.", mixup: "f(g(x)) means you multiply f and g.", tag: "compose-as-multiply", mend: "The output of g goes into f." },
  "chain-rule": { sound: "When there's a function inside another function you take the derivative of the outside and multiply by the derivative of the inside.", mixup: "You only need the derivative of the outside.", tag: "forget-inner", mend: "You also multiply by the derivative of the inside." },
  optimisation: { sound: "The best value is where the derivative is zero, then you check whether it's a maximum or a minimum.", mixup: "It's where the derivative is the biggest.", tag: "biggest-derivative", mend: "It's where the slope is zero." },
  "related-rates": { sound: "You write an equation that links the two quantities, then differentiate both sides with respect to time.", mixup: "They both change at the same rate.", tag: "same-rates", mend: "The rates differ, the equation tells you how." },
};
const student = (...lines: string[]): Turn[] => lines.map((text) => ({ role: "student" as const, text }));

describe("the sample classmate", () => {
  it("has a script for every concept on the sample map", () => {
    expect(Object.keys(demoClassmate).sort()).toEqual(demoGraph.nodes.map((n) => n.id).sort());
    expect(Object.keys(SAID).sort()).toEqual(Object.keys(demoClassmate).sort());
  });

  it("never gives the idea away in its own question", () => {
    for (const [id, s] of Object.entries(demoClassmate)) {
      for (const p of s.points) expect(p.heard.test(p.ask.toLowerCase()), `${id}: ${p.ask}`).toBe(false);
      for (const x of s.slips) expect(x.mended.test(x.ask.toLowerCase()), `${id}: ${x.ask}`).toBe(false);
    }
  });

  for (const [id, x] of Object.entries(SAID)) {
    it(`${id}: a sound explanation passes, a mix-up is questioned and only cleared once it's put right`, () => {
      expect(classmateReport(id, student(x.sound)), x.sound).toMatchObject({ verdict: "correct", wrong: [], skipped: [] });

      const slip = demoClassmate[id].slips.find((s) => s.tag === x.tag)!;
      expect(classmateReply(id, student(x.mixup))).toBe(slip.ask);
      const wrong = classmateReport(id, student(x.mixup));
      expect(wrong.verdict).not.toBe("correct");
      expect(wrong.wrong.map((w) => w.misconceptionTag)).toContain(x.tag);

      const after = classmateReport(id, student(x.mixup, x.mend));
      expect(after.wrong.map((w) => w.misconceptionTag)).not.toContain(x.tag);
      expect(classmateReport(id, student(x.mixup, x.mend, x.sound)).verdict).toBe("correct");
      for (const r of [wrong, after]) expect(TeachReportSchema.safeParse(r).success).toBe(true);
    });
  }

  it("asks about a missing idea, then something new, and never repeats a question", () => {
    const turns: Turn[] = student("It's rise over run basically");
    const seen = new Set<string>();
    for (let i = 0; i < 3; i++) {
      const line = classmateReply("slope", turns);
      expect(seen.has(line)).toBe(false);
      seen.add(line);
      turns.push({ role: "classmate", text: line }, { role: "student", text: "Hmm I am not sure about that one" });
    }
  });

  it("claims nothing when nothing came through", () => {
    const r = classmateReport("fractions", student("I like pizza a lot to be honest"));
    expect(r).toMatchObject({ verdict: "partial", good: [], wrong: [] });
    expect(TeachReportSchema.safeParse(r).success).toBe(true);
  });
});

describe("his face while someone is still typing", () => {
  const face = (soFar: string, turns: Parameters<typeof classmateGlance>[1] = []) => classmateGlance("fractions", turns, soFar);
  // Breaks if the sample's Aster looks confused at someone who is right, or pleased with someone who isn't.
  it("follows the explanation: lost at a mix-up, just listening to a start, delighted when it's all there", () => {
    expect(face("You only divide the top number.")).toBe("puzzled");
    expect(face("Fractions are parts of a whole thing.")).toBe("curious");
    expect(face("You divide the top and the bottom by the same number, so it's still the same amount.")).toBe("got it");
    // What was already explained in an earlier turn still counts.
    expect(face("And it is still the same amount.", [{ role: "student", text: "You divide both the top and bottom by the same number." }, { role: "classmate", text: "Ok" }])).toBe("got it");
  });
});
