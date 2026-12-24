/**
 * What a student chose in Settings. It stays on this device, and sits on <html> as data attributes, where the stylesheet
 * and the components that care about it read it. The root layout puts it there again before the first paint.
 */
export type Prefs = {
  font?: "dyslexia";
  motion?: "reduce";
  scale?: string;
  /** Left out, one crosses the page now and then. */
  meteors?: "off";
  /** How Aster is drawn. Left out, whatever suits the device. */
  aster?: "flat" | "solid";
};
export const PREFS_KEY = "asteria.prefs";
/** The choices that become a data attribute of the same name. */
export const MARKS = ["font", "motion", "meteors", "aster"] as const;

const listeners = new Set<() => void>();
let raw: string | null = null, prefs: Prefs = {};

/** The same object until something changes, so React can compare it. */
export function readPrefs(): Prefs {
  try {
    const now = localStorage.getItem(PREFS_KEY);
    if (now !== raw) [prefs, raw] = [JSON.parse(now ?? "{}") ?? {}, now];
  } catch { /* Storage is blocked or holds junk: what was chosen on this page still counts. */ }
  return prefs;
}
export function watchPrefs(change: () => void) {
  listeners.add(change);
  return () => { listeners.delete(change); };
}

/** Changes one thing and leaves the rest as it was. It shows at once, then it is saved. `undefined` goes back to normal. */
export function choose(change: Prefs) {
  const next = { ...readPrefs(), ...change }, root = document.documentElement;
  for (const k of MARKS) {
    if (next[k]) root.dataset[k] = next[k];
    else delete root.dataset[k];
  }
  if (next.scale && next.scale !== "1") root.style.setProperty("--text-scale", next.scale);
  else root.style.removeProperty("--text-scale");
  [prefs, raw] = [next, JSON.stringify(next)];
  try { localStorage.setItem(PREFS_KEY, raw); } catch { /* It lasts for this page. */ }
  listeners.forEach((l) => l());
}

/** Calls back when one of these choices changes, whoever changed it. */
export function watchMarks(change: () => void, ...names: (typeof MARKS)[number][]) {
  const observer = new MutationObserver(change);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: names.map((n) => `data-${n}`) });
  return () => observer.disconnect();
}

/** Runs before the first paint, so nothing flashes in the wrong size, font or version. */
export const PUT_BACK = `var p=JSON.parse(localStorage.getItem('${PREFS_KEY}')||'{}');${JSON.stringify(MARKS)}.forEach(function(k){if(p[k])d.dataset[k]=p[k]});if(p.scale)d.style.setProperty('--text-scale',p.scale);`;
