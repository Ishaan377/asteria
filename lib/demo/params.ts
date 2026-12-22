import { demoGraph } from "./calculus";

export type Params = Promise<Record<string, string | string[] | undefined>>;

/** A concept id from the address, or null if the sample map has no such concept. */
export const sampleNode = (x: string | string[] | undefined) => (typeof x === "string" && demoGraph.nodes.some((n) => n.id === x) ? x : null);
