import { describe, expect, it } from "vitest";
import { TeachReplySchema } from "./ai/schemas";
import { classmateTurn, demoClassmate } from "./demo/classmate";
import { MOODS, moodOf } from "./mood";

describe("how the classmate feels", () => {
  // Real questions from the live model on 22 December 2026, and what a person would see in them.
  it.each([
    ["Wait, so if I increase the resistance instead, does the current go down?", "puzzled"],
    ["That makes sense, but why does the temperature have to stay the same for it to work?", "got it"],
    ["Oh wait, what if the glass of water with two spoons is way bigger than the other one?", "puzzled"],
    ["What happens if you add like five spoons instead?", "curious"],
    ["Whoa, so they're the same number?", "surprised"],
  ])("%s", (text, mood) => expect(moodOf(text)).toBe(mood));

  // Breaks if a provider that only knows the old format (one field, "reply") is turned away for lacking a mood.
  it("is asked for, but an answer without one still counts", () => {
    expect(TeachReplySchema.parse({ reply: "Why?" })).toEqual({ reply: "Why?" });
    for (const mood of MOODS) expect(TeachReplySchema.safeParse({ reply: "Why?", mood }).success).toBe(true);
    expect(TeachReplySchema.safeParse({ reply: "Why?", mood: "furious" }).success).toBe(false);
  });

  it("follows the script in the sample: puzzled by a mix-up, curious about a gap, and it clicks once both ideas are in", () => {
    const say = (...text: string[]) => text.map((t) => ({ role: "student" as const, text: t }));
    expect(classmateTurn("fractions", say("You only divide the top by a number and keep the bottom")).mood).toBe("puzzled");
    expect(classmateTurn("fractions", say("It is a way of writing a part of a whole thing")).mood).toBe("curious");
    const both = classmateTurn("fractions", say("Divide both the top and the bottom by the same number, and it stays the same amount"));
    expect([both.reply, both.mood]).toEqual([demoClassmate.fractions.stretch, "got it"]);
  });
});
