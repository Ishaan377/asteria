import { describe, expect, it } from "vitest";
import { calc } from "./fixtures";
import { prerequisiteChain } from "./chain";

describe("map spotlight", () => {
  it("follows all prerequisite branches but no downstream branches", () => {
    expect(prerequisiteChain(calc, "derivative").sort()).toEqual(["algebra", "derivative", "fractions", "slope"]);
    expect(prerequisiteChain(calc, "fractions")).toEqual(["fractions"]);
  });
});
