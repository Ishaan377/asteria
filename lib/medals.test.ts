import { describe, expect, it } from "vitest";
import { medalFor, nextMedal, trophyFor } from "./medals";

describe("medals", () => {
  it("move up at a quarter, three fifths and all of a subject", () => {
    expect([3, 4, 9, 10, 15, 16].map((n) => medalFor(n, 16).tier)).toEqual(["none", "bronze", "bronze", "silver", "silver", "gold"]);
    expect(nextMedal(medalFor(3, 16))).toBe("1 more for bronze");
    expect(nextMedal(medalFor(16, 16))).toBeNull();
  });
  it("can't be won with one answer on a tiny map, and still reach gold there", () => {
    expect(medalFor(1, 4).tier).toBe("none");
    expect(medalFor(2, 2).tier).toBe("gold");
    expect(medalFor(0, 0)).toEqual({ tier: "none", next: null });
  });
});

describe("the trophy", () => {
  it("grows at one, three and five mastered subjects and says what comes next", () => {
    expect([0, 1, 2, 3, 5, 9].map((n) => trophyFor(n).level)).toEqual([0, 1, 1, 2, 3, 3]);
    expect(trophyFor(1).next).toEqual({ subjects: 3, more: 2 });
    expect(trophyFor(6).next).toBeNull();
  });
});
