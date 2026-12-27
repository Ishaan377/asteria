import { describe, expect, it } from "vitest";
import { doodleFor, DOODLES, noteFrom, noteLine, notebook, PAGE, readNote } from "./notebook";
import type { Turn } from "./teachback";

const me = (text: string): Turn => ({ role: "student", text }), him = (text: string): Turn => ({ role: "classmate", text });

describe("what Aster writes down", () => {
  it("is the last explanation, in the student's own words", () => {
    expect(noteFrom([me("You only divide the top by a number."), him("Is it still half?"), me("No. You divide both the top and the bottom by the same number, and it stays the same amount.")]))
      .toBe("You divide both the top and the bottom by the same number, and it stays the same amount.");
    expect(noteFrom([me("Oh wait. Hang on. Slope is how much it goes up for each step across. Not the other way round.")])).toBe("Slope is how much it goes up for each step across. Not the other way round.");
  });
  it("skips a last word that explains nothing", () => {
    expect(noteFrom([me("Slope is how much it goes up for every step across."), him("Always?"), me("Yes, always.")])).toBe("Slope is how much it goes up for every step across.");
    expect(noteFrom([me("yes"), him("What?"), me("no")])).toBeNull();
    expect(noteFrom([])).toBeNull();
  });
  it("keeps whole sentences from the end when it is too long for a page", () => {
    const end = "So a limit is the value it heads for, even if it never gets there.", note = noteFrom([me(`${"I will start with a long story about a race and a tortoise that nobody asked for. ".repeat(4)}${end}`)])!;
    expect(note.length).toBeLessThanOrEqual(PAGE);
    expect(note.endsWith(end)).toBe(true);
    expect(note).toMatch(/^[A-Z]/);
  });
  it("cuts one endless sentence between two words", () => {
    const note = noteFrom([me("because ".repeat(60).trim())])!;
    expect(note.length).toBeLessThanOrEqual(PAGE);
    expect(note).toMatch(/because…$/);
  });
  it("doesn't break a decimal or a fraction in two", () => {
    expect(noteFrom([me("If you divide 3.5 by 7 you get 0.5, which is the same as 1/2.")])).toBe("If you divide 3.5 by 7 you get 0.5, which is the same as 1/2.");
  });
});

describe("the notebook", () => {
  it("reads its own lines back, with the day the app puts in front", () => {
    const line = noteLine("Chain rule: inside first", "Do the outside: then the inside.");
    expect(readNote(`2026-12-27: ${noteLine("Fractions", "Divide both.")}`)).toEqual({ day: "2026-12-27", name: "Fractions", words: "Divide both." });
    expect(readNote(line)!.words).toContain("then the inside.");
    expect(readNote("2026-12-27: Taught back Fractions: correct")).toBeNull();
  });
  it("has one page for each concept, the latest version, newest first", () => {
    const row = (node_id: string, note: string, at: string) => ({ node_id, text: `2026-12-2${at}: ${noteLine(node_id, note)}`, updated_at: `2026-12-2${at}` });
    expect(notebook([row("a", "old", "1"), row("b", "b", "3"), row("a", "new", "5"), { node_id: "c", text: "2026-12-21: Lesson on C: 2/2 checks right, 2 sure", updated_at: "2026-12-29" }]).map((p) => [p.nodeId, p.words])).toEqual([["a", "new"], ["b", "b"]]);
  });
  it("always draws the same thing beside the same concept", () => {
    expect(doodleFor("Fractions")).toBe("pizza");
    expect(doodleFor("Slope")).toBe("hill");
    for (const n of ["Osmosis", "World War I", "Limits"]) expect(DOODLES).toContain(doodleFor(n));
    expect(doodleFor("Osmosis")).toBe(doodleFor("Osmosis"));
  });
});
