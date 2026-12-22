import { describe, expect, it } from "vitest";
import { nextMastery, outcomeMastery } from "./mastery";
import type { Mastery } from "./graph/types";

describe("nextMastery", () => {
  const all: Mastery[] = ["untested", "green", "amber", "gap"];
  it.each(all)("latest evidence wins from %s", (prev) => {
    expect(nextMastery(prev, "correct")).toBe("green");
    expect(nextMastery(prev, "partial")).toBe("amber");
    expect(nextMastery(prev, "wrong")).toBe("gap");
  });
});

describe("outcomeMastery", () => {
  const lesson = { mastery: "amber" as const, ifCurrentIn: ["gap", "untested"] as ("gap" | "untested")[] };
  it("lets a passed lesson lift a gap or an untested concept to shaky, never to understood", () => {
    expect(outcomeMastery("gap", lesson)).toBe("amber");
    expect(outcomeMastery(undefined, lesson)).toBe("amber");
  });
  it("never lets a lesson downgrade an understood concept", () => {
    expect(outcomeMastery("green", lesson)).toBeNull();
  });
  it("changes nothing when the activity proved nothing", () => {
    expect(outcomeMastery("gap", { mastery: null })).toBeNull();
    expect(outcomeMastery("gap", {})).toBeNull();
  });
});
