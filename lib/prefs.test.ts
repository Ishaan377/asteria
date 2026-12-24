import { beforeEach, describe, expect, it, vi } from "vitest";

/** A page with just enough of a browser: attributes on <html>, one style and a small store. */
function page(saved?: string) {
  const store = new Map<string, string>(saved === undefined ? [] : [["asteria.prefs", saved]]), style = new Map<string, string>(), dataset: Record<string, string> = {};
  const documentElement = { dataset, style: { setProperty: (k: string, v: string) => style.set(k, v), removeProperty: (k: string) => style.delete(k) } };
  const localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
  vi.stubGlobal("document", { documentElement });
  vi.stubGlobal("localStorage", localStorage);
  return { dataset, style, documentElement, localStorage, saved: () => JSON.parse(store.get("asteria.prefs") ?? "{}") };
}
const load = () => import("./prefs");
beforeEach(() => { vi.resetModules(); });

describe("what a student chose in Settings", () => {
  it("shows at once, and one choice never undoes another", async () => {
    const p = page(), { choose, readPrefs } = await load();
    choose({ motion: "reduce" });
    choose({ aster: "flat" });
    choose({ meteors: "off", scale: "1.12" });
    expect(p.dataset).toEqual({ motion: "reduce", aster: "flat", meteors: "off" });
    expect(p.style.get("--text-scale")).toBe("1.12");
    expect(p.saved()).toEqual({ motion: "reduce", aster: "flat", meteors: "off", scale: "1.12" });
    choose({ meteors: undefined, scale: "1" });
    expect(p.dataset).toEqual({ motion: "reduce", aster: "flat" });
    expect(p.style.size).toBe(0);
    expect(readPrefs()).toMatchObject({ motion: "reduce", aster: "flat" });
  });
  it("keeps what was saved by an earlier version of the app", async () => {
    const p = page('{"font":"dyslexia","scale":"1.25"}'), { choose } = await load();
    choose({ aster: "solid" });
    expect(p.saved()).toEqual({ font: "dyslexia", scale: "1.25", aster: "solid" });
  });
  it("is the same object until something changes, and tells whoever is watching", async () => {
    page('{"font":"dyslexia"}');
    const { choose, readPrefs, watchPrefs } = await load(), told = vi.fn(), before = readPrefs();
    expect(readPrefs()).toBe(before);
    const stop = watchPrefs(told);
    choose({ meteors: "off" });
    expect(readPrefs()).not.toBe(before);
    stop();
    choose({ meteors: undefined });
    expect(told).toHaveBeenCalledTimes(1);
  });
  it("still works for this page when storage is blocked, and shrugs off junk", async () => {
    const p = page("not json"), first = await load();
    expect(first.readPrefs()).toEqual({});
    vi.resetModules();
    const no = () => { throw new Error("blocked"); };
    vi.stubGlobal("localStorage", { getItem: no, setItem: no });
    const { choose, readPrefs } = await load();
    choose({ aster: "flat" });
    choose({ meteors: "off" });
    expect(readPrefs()).toEqual({ aster: "flat", meteors: "off" });
    expect(p.dataset).toEqual({ aster: "flat", meteors: "off" });
  });
  // Breaks if a choice is added to Settings and forgotten in the script that runs before the first paint.
  it("comes back before the first paint exactly as it was chosen", async () => {
    const chosen = page(), { choose, PUT_BACK } = await load();
    choose({ font: "dyslexia", motion: "reduce", meteors: "off", aster: "solid", scale: "1.25" });
    const later = page(JSON.stringify(chosen.saved()));
    new Function("d", "localStorage", PUT_BACK)(later.documentElement, later.localStorage);
    expect(later.dataset).toEqual(chosen.dataset);
    expect(later.style).toEqual(chosen.style);
  });
});
