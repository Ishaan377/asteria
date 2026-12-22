import { describe, expect, it } from "vitest";
import { demoGraph } from "@/lib/demo/calculus";
import { calc } from "./fixtures";
import { travelReason, travelRoute } from "./route";
import type { Graph } from "./types";

const joined = (g: Graph, ids: string[]) =>
  ids.slice(1).every((id, i) => g.links.some((l) => (l.source === ids[i] && l.target === id) || (l.target === ids[i] && l.source === id)));

describe("travelRoute", () => {
  // Breaks if backtracking follows the links forwards: source is the prerequisite, target the dependent.
  it("goes back from a concept to its prerequisite, against the link", () => {
    expect(travelRoute(calc, "slope", "fractions")).toEqual({ kind: "back", ids: ["slope", "fractions"] });
  });
  it("visits every concept in between, in the order the student passes them", () => {
    expect(travelRoute(calc, "chainRule", "fractions")).toEqual({ kind: "back", ids: ["chainRule", "derivative", "slope", "fractions"] });
  });
  it("comes back up the same way for the retest", () => {
    expect(travelRoute(calc, "fractions", "chainRule")).toEqual({ kind: "forward", ids: ["fractions", "slope", "derivative", "chainRule"] });
  });
  it("takes the shortest real chain through a branching map, both ways", () => {
    const down = travelRoute(demoGraph, "related-rates", "functions");
    const up = travelRoute(demoGraph, "functions", "related-rates");
    expect(down.ids).toEqual(["related-rates", "chain-rule", "composition", "functions"]);
    expect(up.ids).toEqual([...down.ids].reverse());
    expect(joined(demoGraph, down.ids)).toBe(true);
  });
  it("says when it is the same concept, or when no chain joins the two", () => {
    expect(travelRoute(calc, "slope", "slope")).toEqual({ kind: "same", ids: ["slope"] });
    expect(travelRoute(calc, "slope", "algebra")).toEqual({ kind: "none", ids: ["algebra"] });
  });
  it("has no route from nowhere, from a deleted concept or to one", () => {
    expect(travelRoute(calc, null, "slope")).toEqual({ kind: "none", ids: ["slope"] });
    expect(travelRoute(calc, "gone", "slope")).toEqual({ kind: "none", ids: ["slope"] });
    expect(travelRoute(calc, "slope", "gone")).toEqual({ kind: "none", ids: [] });
  });
});

describe("travelReason", () => {
  const say = (from: string, to: string) => travelReason(travelRoute(calc, from, to), (id) => id);
  it("explains a direct prerequisite, and names what lies in between", () => {
    expect(say("slope", "fractions")).toBe("slope builds directly on fractions.");
    expect(say("derivative", "fractions")).toBe("derivative builds on fractions, through slope.");
  });
  it("explains the return, and says the foundation is in place only when it is", () => {
    expect(say("fractions", "slope")).toBe("It builds on fractions.");
    expect(travelReason(travelRoute(calc, "fractions", "slope"), (id) => id, true)).toBe("Back up to where you were stuck, with fractions in place.");
  });
});
