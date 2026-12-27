import { aiResponse } from "@/lib/ai/once";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { aiBudget, aiErrorResponse, AIError, callJSON } from "@/lib/ai/client";
import { checkQuestions } from "@/lib/ai/opinion";
import { loadNodeContext } from "@/lib/ai/context";
import { liveDeps } from "@/lib/ai/live";
import { DIAGNOSTIC_SYSTEM, diagnosticUserText } from "@/lib/ai/prompts/diagnostic";
import { askedBefore, newQuestions, noted, readAsked, roundKey } from "@/lib/rootcause/asked";
import { isRepeatMisconception, tidyMCQ } from "@/lib/rootcause/mcq";

export const maxDuration = 300;
const Body = z.object({ mapId: z.uuid(), nodeId: z.string().max(60), round: z.number().int().min(0).max(20).default(0) });

/** Two diagnostic questions (main + follow-up) on one concept, plus this student's past misconceptions there. */
export async function POST(req: Request) {
  const budget = aiBudget(req.signal, false, req.headers.get("x-asteria-backup") === "yes");
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Bad request." }, { status: 400 });
  const { mapId, nodeId, round } = parsed.data;

  const ctx = await loadNodeContext(mapId, nodeId);
  if (!ctx) return NextResponse.json({ error: "Concept not found." }, { status: 404 });

  return aiResponse(req, user.id, parsed.data, async (report) => {
    let checked = false;
    try {
      const store = liveDeps().store, record = `diag:asked:${mapId}`, now = roundKey(nodeId, round), asked = async () => readAsked(await store.cacheGet(record).catch(() => undefined)), before = askedBefore(await asked(), now);
      // Cached per concept and round, so retrying a run soon after gets the same questions, and a new round gets fresh ones.
      const out = await callJSON({
        budget,
        report,
        userId: user.id,
        schema: newQuestions(before),
        system: DIAGNOSTIC_SYSTEM,
        parts: [{ text: diagnosticUserText(ctx, before) }],
        cacheKey: `diag:v1:${mapId}:${nodeId}:${round}:${ctx.memories.length}`,
        cacheTtlH: 24 * 3,
        verify: (d, writer, signal) => checkQuestions([d.main, d.followUp], writer, signal),
        served: (_, agreed) => { checked = agreed; },
      });
      // Read again: the next concept's questions are often written at the same time.
      await store.cacheSet(record, { ...(await asked()), [now]: [noted(out.main), noted(out.followUp)] }, 24 * 30).catch(() => {});
      const main = tidyMCQ(out.main, `${user.id}:${nodeId}:m`);
      const followUp = tidyMCQ(out.followUp, `${user.id}:${nodeId}:f`);
      if (!main || !followUp) throw new AIError("invalid");
      const repeatTags = [...new Set(out.main.options.concat(out.followUp.options).map((o) => o.misconceptionTag))].filter((t) => isRepeatMisconception(t, ctx.memoryRows));
      return NextResponse.json({ main: { ...main, checked }, followUp: { ...followUp, checked }, repeatTags });
    } catch (e) {
      const { body, status } = aiErrorResponse(e);
      return NextResponse.json(body, { status });
    }
  });
}
