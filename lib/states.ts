import { depths } from "./graph/dag";
import type { Graph, Mastery } from "./graph/types";

/** Every concept's state in one fixed order: foundations first, then by name. */
export function orderedStates(graph: Graph, mastery: Record<string, Mastery>): Mastery[] {
  const d = depths(graph);
  return [...graph.nodes].sort((a, b) => (d[a.id] ?? 0) - (d[b.id] ?? 0) || a.id.localeCompare(b.id)).map((n) => mastery[n.id] ?? "untested");
}
