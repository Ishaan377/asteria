import { prerequisiteChain } from "./graph/chain";
import { depths } from "./graph/dag";
import type { Graph, Mastery } from "./graph/types";

/** What a student said is on a test: their own words, and the concepts on their map those words stand for. */
export type TestScope = { text: string; ids: string[] };

const SMALL = new Set(["the", "a", "an", "of", "in", "on", "to", "and", "for", "with", "chapter", "chapters", "ch", "unit", "topic", "topics", "section", "all", "basics", "basic", "intro", "introduction"]);
const stem = (w: string) => (w.length > 4 && w.endsWith("ies") ? w.slice(0, -3) + "y" : w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w);
const words = (s: string) => (s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").match(/[\p{L}\p{N}]+/gu) ?? []).filter((w) => !SMALL.has(w)).map(stem);

function edits(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}
type Same = (a: string, b: string) => boolean;
/** How closely two words must agree, strictest first: "fraction" must never settle for "function" while a fraction exists. */
const CLOSENESS: Same[] = [
  (a, b) => a === b,
  (a, b) => Math.min(a.length, b.length) >= 5 && edits(a, b) <= 1,
  // Another ending (differentiate, differentiation).
  (a, b) => {
    const long = Math.max(a.length, b.length), short = Math.min(a.length, b.length);
    let same = 0;
    while (same < short && a[same] === b[same]) same++;
    return same >= 6 && same >= long * 0.6;
  },
];
const covers = (needles: string[], hay: string[], same: Same) => needles.length > 0 && needles.every((n) => hay.some((h) => same(n, h)));

function pagesIn(phrase: string): [number, number] | null {
  const m = phrase.match(/\bp(?:ages?|gs?|p)?\.?\s*(\d{1,4})(?:\s*(?:-|–|—|to)\s*(\d{1,4}))?/i);
  if (!m) return null;
  const a = Number(m[1]), b = Number(m[2] ?? m[1]);
  return [Math.min(a, b), Math.max(a, b)];
}

/** Concepts one phrase stands for: by name first, then by page of the notes, then by what the concept's summary says. */
function find(phrase: string, graph: Graph): string[] {
  if (/^\s*(everything|all of it|whole (map|book|course|syllabus)|full syllabus)\s*$/i.test(phrase)) return graph.nodes.map((n) => n.id);
  const pages = pagesIn(phrase);
  if (pages) return graph.nodes.filter((n) => n.pages.some((p) => p >= pages[0] && p <= pages[1])).map((n) => n.id);
  const said = words(phrase);
  if (!said.length) return [];
  const named = graph.nodes.map((n) => ({ id: n.id, name: words(n.name), about: words(n.summary) }));
  const by = (test: (n: (typeof named)[number], same: Same) => boolean) => {
    for (const same of CLOSENESS) {
      const hit = named.filter((n) => test(n, same));
      if (hit.length) return hit.map((n) => n.id);
    }
    return null;
  };
  return by((n, same) => n.name.length === said.length && covers(said, n.name, same))
    ?? by((n, same) => covers(n.name, said, same)) // "the chain rule and how to use it"
    ?? by((n, same) => covers(said, n.name, same)) // "rules" for the chain, power and product rules
    ?? by((n, same) => covers(said, n.about, same))
    ?? [];
}

/** Reads a typed list of test topics. Anything the map has nothing for comes back in `missing`, in the student's words. */
export function readPortions(text: string, graph: Graph): { ids: string[]; missing: string[] } {
  const ids = new Set<string>(), missing: string[] = [];
  for (const phrase of text.split(/[,;\n•·]+/).map((p) => p.trim().replace(/^[-*\d.)\s]+(?=\p{L})/u, "")).filter(Boolean)) {
    let hits = find(phrase, graph);
    const parts = phrase.split(/\s+(?:and|&|\+)\s+/i);
    // "Chain rule and limits" is two topics; "Supply and demand" may be one.
    if (parts.length > 1 && !graph.nodes.some((n) => hits.length === 1 && n.id === hits[0] && covers(words(phrase), words(n.name), CLOSENESS[1]))) {
      const each = parts.map((p) => find(p, graph));
      if (each.some((e) => e.length)) {
        hits = each.flat();
        parts.forEach((p, i) => !each[i].length && missing.push(p.trim()));
      }
    }
    if (hits.length) hits.forEach((id) => ids.add(id));
    else missing.push(phrase);
  }
  return { ids: graph.nodes.filter((n) => ids.has(n.id)).map((n) => n.id), missing };
}

/** The map for one test: its topics, everything they rest on, and the links between those. Foundations come first. */
export function testMap(graph: Graph, ids: string[]): { graph: Graph; topics: string[]; under: string[] } {
  const on = new Set(ids.filter((id) => graph.nodes.some((n) => n.id === id)));
  const keep = new Set([...on].flatMap((id) => prerequisiteChain(graph, id)));
  const depth = depths(graph);
  const order = graph.nodes.filter((n) => keep.has(n.id)).map((n) => n.id).sort((a, b) => (depth[a] ?? 0) - (depth[b] ?? 0));
  return {
    graph: { nodes: graph.nodes.filter((n) => keep.has(n.id)), links: graph.links.filter((l) => keep.has(l.source) && keep.has(l.target)) },
    topics: order.filter((id) => on.has(id)),
    under: order.filter((id) => !on.has(id)),
  };
}

/** The concepts a saved scope points at. If the map was rebuilt since, the student's words are read again. */
export function scopeIds(scope: TestScope | undefined, graph: Graph): string[] {
  if (!scope) return [];
  const known = scope.ids.filter((id) => graph.nodes.some((n) => n.id === id));
  return known.length ? known : readPortions(scope.text, graph).ids;
}

export function readiness(ids: string[], mastery: Record<string, Mastery>) {
  return { ready: ids.filter((id) => mastery[id] === "green").length, total: ids.length };
}

/** Saved scopes live in the student's own profile settings. Anything malformed is dropped. */
export function readScopes(settings: unknown): Record<string, TestScope> {
  const tests = (settings as { tests?: unknown } | null)?.tests;
  if (!tests || typeof tests !== "object") return {};
  return Object.fromEntries(Object.entries(tests as Record<string, unknown>).flatMap(([id, v]) => {
    const s = v as Partial<TestScope> | null;
    return s && typeof s.text === "string" && Array.isArray(s.ids) ? [[id, { text: s.text, ids: s.ids.filter((x) => typeof x === "string") }]] : [];
  }));
}
