import type { Graph, Mastery } from "@/lib/graph/types";
import { medalFor, nextMedal, TIER_NAME } from "@/lib/medals";
import { orderedStates } from "@/lib/states";
import { Medal } from "./Medal";

/** Shown once, at the answer that tipped a subject into its next medal. Nothing appears otherwise. */
export function MedalEarned({ graph, mastery, gained, subject, icon = "book" }: { graph: Graph; mastery: Record<string, Mastery>; /** The concept that just became understood. */ gained: string; subject: string; icon?: string }) {
  const green = graph.nodes.filter((n) => mastery[n.id] === "green").length, now = medalFor(green, graph.nodes.length);
  if (mastery[gained] !== "green" || now.tier === "none" || now.tier === medalFor(green - 1, graph.nodes.length).tier) return null;
  return (
    <section role="status" className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-[22px] bg-paper p-5 ring-1 ring-line">
      <Medal states={orderedStates(graph, mastery)} icon={icon} size={104} turn />
      <div className="min-w-52 flex-1">
        <p className="font-display text-2xl font-bold">{TIER_NAME[now.tier]} medal for {subject}</p>
        <p className="mt-1 text-ink-2">{green} of {graph.nodes.length} concepts understood.{now.next ? ` ${nextMedal(now)}.` : " That's all of them."}</p>
      </div>
    </section>
  );
}
