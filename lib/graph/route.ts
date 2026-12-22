import type { Graph } from "./types";
import { recoveryPath } from "./unlock";

/**
 * How to get from one concept to another along real prerequisite links.
 * `back`: down towards foundations, against the links. `forward`: up from a prerequisite to what builds on it.
 * `same`: another activity on the concept the student is already on. `none`: no chain of links joins them.
 */
export type Route = { kind: "back" | "forward"; ids: string[] } | { kind: "same" | "none"; ids: string[] };

export function travelRoute(graph: Graph, from: string | null | undefined, to: string): Route {
  const has = (id: string) => graph.nodes.some((n) => n.id === id);
  if (!has(to) || !from || !has(from)) return { kind: "none", ids: has(to) ? [to] : [] };
  if (from === to) return { kind: "same", ids: [to] };
  // Links run prerequisite → dependent, so the way back is a recovery path walked in reverse.
  const down = recoveryPath(graph, to, from);
  if (down.length) return { kind: "back", ids: [...down].reverse() };
  const up = recoveryPath(graph, from, to);
  if (up.length) return { kind: "forward", ids: up };
  return { kind: "none", ids: [to] };
}

/**
 * Why the student is going there, in one sentence built from the map alone. `solid`: the concept they are leaving
 * is marked understood; without it, the way up claims nothing about what they know.
 */
export function travelReason(route: Route, name: (id: string) => string, solid = false): string {
  const { ids, kind } = route;
  if (kind === "back") {
    const [here, there] = [name(ids[0]), name(ids[ids.length - 1])];
    if (ids.length === 2) return `${here} builds directly on ${there}.`;
    const via = ids.slice(1, -1).map(name);
    return `${here} builds on ${there}, through ${via.length > 2 ? `${via.length} concepts in between` : via.join(" and ")}.`;
  }
  if (kind === "forward") return solid ? `Back up to where you were stuck, with ${name(ids[0])} in place.` : `It builds on ${name(ids[0])}.`;
  return "";
}
