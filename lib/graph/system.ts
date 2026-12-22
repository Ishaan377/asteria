import type { Graph } from "./types";
import { dependentsDirect, prerequisitesOf } from "./dag";

/**
 * A star's own system: what it needs on the inner orbits, what builds on it on the outer ones. Built only from the
 * map's direct links, so nothing here is presented as a subtopic. Every planet is the real concept, by id.
 */
export type Orbit = { kind: "prerequisite" | "dependent"; ids: string[]; radius: number };
export type StarSystem = { id: string; prerequisites: string[]; dependents: string[]; orbits: Orbit[]; radius: number };

const FIRST = 17, STEP = 7;
const ROOM = { prerequisite: 5, dependent: 6 };

export function starSystem(graph: Graph, id: string): StarSystem {
  const uniq = (ids: string[]) => [...new Set(ids)].filter((x) => x !== id && graph.nodes.some((n) => n.id === x));
  const prerequisites = uniq(prerequisitesOf(graph, id));
  const dependents = uniq(dependentsDirect(graph, id)).filter((x) => !prerequisites.includes(x));
  const orbits: Orbit[] = [];
  const add = (kind: Orbit["kind"], ids: string[]) => {
    // A crowded system gets another orbit rather than planets on top of each other, shared out evenly.
    const rings = Math.ceil(ids.length / ROOM[kind]);
    for (let r = 0; r < rings; r++) {
      orbits.push({ kind, ids: ids.filter((_, i) => i % rings === r), radius: FIRST + orbits.length * STEP });
    }
  };
  add("prerequisite", prerequisites);
  add("dependent", dependents);
  return { id, prerequisites, dependents, orbits, radius: orbits.at(-1)?.radius ?? FIRST };
}
