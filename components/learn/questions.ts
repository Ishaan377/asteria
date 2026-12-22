import { postAI, type Report } from "@/lib/ai/progress";
import type { MCQ } from "@/lib/rootcause/mcq";
import { diagRound } from "@/lib/rootcause/round";

export type Diagnostic = { main: MCQ; followUp: MCQ; repeatTags: string[] };

export const browserStore = () => (typeof window === "undefined" ? null : window.localStorage);

/** The two questions on one concept. The server keeps them, so asking early makes the real request instant. */
export async function fetchDiagnostic(mapId: string, nodeId: string, report?: Report): Promise<Diagnostic> {
  // A new round after each finished diagnosis, so a retest gets fresh questions instead of the cached ones.
  const round = diagRound(browserStore(), mapId, nodeId);
  const res = await postAI("/api/ai/diagnostic", { mapId, nodeId, round }, report);
  const body = await res.json();
  if (!res.ok) throw new Error(body.error ?? "Couldn't get a question.");
  return body;
}
