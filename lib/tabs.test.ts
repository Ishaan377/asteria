import { afterEach, describe, expect, it, vi } from "vitest";
import { pageBefore, tabMove, type Tabs } from "./tabs";

const sample: Tabs = { hrefs: ["/try", "/try/map", "/try/medals", "/try/settings"], dashboard: null };
const app: Tabs = { hrefs: ["/app", "/app/subjects", "/app/planner"], dashboard: "/app" };

/** Follows a set of clicks and returns what the browser would remember. */
function walk(tabs: Tabs, start: string[], clicks: string[]) {
  const history = [...start];
  for (const to of clicks) {
    const move = tabMove(history.at(-1)!, to, tabs, history.at(-2) ?? null);
    if (move === "back") history.pop();
    else if (move === "replace") history[history.length - 1] = to;
    else history.push(to);
  }
  return history;
}

describe("tabMove", () => {
  it("leaves one step between the sample and the page before it, however many tabs were opened", () => {
    expect(walk(sample, ["/", "/try"], ["/try/map", "/try/medals", "/try/settings", "/try", "/try/map"])).toEqual(["/", "/try/map"]);
  });
  it("keeps a lesson or a diagnosis as a page to come back to", () => {
    expect(walk(sample, ["/", "/try", "/try/rootcause?node=slope"], ["/try/medals"])).toEqual(["/", "/try", "/try/rootcause?node=slope", "/try/medals"]);
  });
  it("never leaves the same page twice in a row", () => {
    expect(walk(sample, ["/", "/try", "/try/rootcause?node=slope"], ["/try"])).toEqual(["/", "/try"]);
    expect(walk(sample, ["/", "/try"], ["/try", "/try"])).toEqual(["/", "/try"]);
  });
  it("signed in, goes back to the dashboard from any tab", () => {
    expect(walk(app, ["/app"], ["/app/subjects", "/app/planner"])).toEqual(["/app", "/app/planner"]);
    expect(walk(app, ["/app"], ["/app/subjects", "/app"])).toEqual(["/app"]);
    expect(walk(app, ["/app", "/app/subjects/7"], ["/app/planner"])).toEqual(["/app", "/app/subjects/7", "/app/planner"]);
  });
});

describe("pageBefore", () => {
  afterEach(() => vi.unstubAllGlobals());
  const at = (index: number, urls: (string | null)[]) => vi.stubGlobal("window", { location: { origin: "https://a.test" }, navigation: { entries: () => urls.map((url) => ({ url })), currentEntry: { index } } });
  it("names our own previous page, and nothing else", () => {
    at(1, ["https://a.test/try/map?node=slope", "https://a.test/try"]);
    expect(pageBefore()).toBe("/try/map?node=slope");
    at(0, ["https://a.test/try"]);
    expect(pageBefore()).toBeNull();
    at(1, ["https://other.test/try", "https://a.test/try"]);
    expect(pageBefore()).toBeNull();
    vi.stubGlobal("window", { location: { origin: "https://a.test" } });
    expect(pageBefore()).toBeNull();
  });
});
