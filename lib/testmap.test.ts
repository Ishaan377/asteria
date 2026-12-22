import { describe, expect, it } from "vitest";
import { demoGraph as g } from "./demo/calculus";
import { readiness, readPortions, readScopes, scopeIds, testMap } from "./testmap";

const ids = (text: string) => readPortions(text, g).ids.sort();

describe("reading what's on a test", () => {
  it("finds concepts by name, whatever the case, plural or small spelling slip", () => {
    expect(ids("Chain Rule, the derivative")).toEqual(["chain-rule", "derivative"]);
    expect(ids("derivatives; optimization\nfraction")).toEqual(["derivative", "fractions", "optimisation"]);
    expect(ids("functons")).toEqual(["functions"]);
    expect(ids("1. Limits\n2. Related rate")).toEqual(["limits", "related-rates"]);
  });
  it("splits topics joined with and, but keeps a name that contains it whole", () => {
    expect(ids("chain rule and limits")).toEqual(["chain-rule", "limits"]);
    const econ = { nodes: [{ id: "sd", name: "Supply and demand", summary: "Prices", pages: [], fromNotes: true }, { id: "s", name: "Supply curves", summary: "", pages: [], fromNotes: true }], links: [] };
    expect(readPortions("supply and demand", econ).ids).toEqual(["sd"]);
  });
  it("understands a shared word, a page range and everything", () => {
    expect(ids("rules")).toEqual(["chain-rule", "power-rule", "product-rule"]);
    expect(ids("pages 10-11")).toEqual(["power-rule", "product-rule"]);
    expect(ids("everything")).toHaveLength(g.nodes.length);
    expect(ids("differentiation")).toEqual(["chain-rule", "product-rule"]);
  });
  it("says what the map has nothing for instead of guessing", () => {
    expect(readPortions("limits, integration by parts, matrices", g)).toEqual({ ids: ["limits"], missing: ["integration by parts", "matrices"] });
    expect(readPortions("  , \n", g)).toEqual({ ids: [], missing: [] });
  });
});

describe("the map for a test", () => {
  it("adds everything the topics rest on, foundations first, and nothing that builds on them", () => {
    const m = testMap(g, ["slope", "limits"]);
    expect(m.topics.sort()).toEqual(["limits", "slope"]);
    expect(m.under.sort()).toEqual(["algebra", "fractions", "functions", "graphs"]);
    expect(m.graph.links.every((l) => m.graph.nodes.some((n) => n.id === l.source) && m.graph.nodes.some((n) => n.id === l.target))).toBe(true);
    expect(testMap(g, ["gone"]).graph.nodes).toEqual([]);
  });
  it("counts only understood topics as ready", () => {
    expect(readiness(["slope", "limits"], { slope: "green", limits: "amber" })).toEqual({ ready: 1, total: 2 });
  });
  it("survives a rebuilt map and a damaged save", () => {
    expect(scopeIds({ text: "slope", ids: ["old-id"] }, g)).toEqual(["slope"]);
    expect(scopeIds(undefined, g)).toEqual([]);
    expect(readScopes({ tests: { a: { text: "x", ids: ["y", 3] }, b: { ids: [] }, c: null } })).toEqual({ a: { text: "x", ids: ["y"] } });
    expect(readScopes(null)).toEqual({});
  });
});
