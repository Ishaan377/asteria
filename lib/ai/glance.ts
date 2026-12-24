import "server-only";
import { z } from "zod";
import { GLANCES, type Glance } from "@/lib/glance";
import { asterModel, roomForExtras } from "./adaption";
import { liveDeps } from "./live";
import { GLANCE_SYSTEM, glanceUserText } from "./prompts/glance";

const Look = z.object({ mood: z.enum(GLANCES) });
const jsonSchema = z.toJSONSchema(Look, { target: "draft-7" });

// For one student, on this server: plenty for someone typing steadily, too few to be worth abusing.
const A_MINUTE = 10;
const lately = new Map<string, number[]>();
function tooMany(userId: string, now: number) {
  const recent = (lately.get(userId) ?? []).filter((t) => now - t < 60_000);
  if (recent.length >= A_MINUTE) return true;
  if (lately.size > 500) lately.clear();
  lately.set(userId, [...recent, now]);
  return false;
}

/**
 * How an unfinished explanation is landing, so Aster can react while the student is still talking. It is a bonus: only
 * Adaption is fast enough, and if it is busy, slow or not set up the answer is null and he simply keeps listening.
 * It never counts as evidence of what someone knows.
 */
export async function glance(o: { userId: string; concept: string; said: string; asked?: string; signal?: AbortSignal }): Promise<Glance | null> {
  const model = asterModel(process.env);
  if (!model || !roomForExtras() || tooMany(o.userId, Date.now())) return null;
  const limit = AbortSignal.timeout(3_000), signal = o.signal ? AbortSignal.any([o.signal, limit]) : limit;
  try {
    const { text } = await liveDeps().generate({ model, system: GLANCE_SYSTEM, parts: [{ text: glanceUserText(o.concept, o.said, o.asked) }], jsonSchema, signal, timeoutMs: 3_000 });
    return Look.parse(JSON.parse(text ?? "null")).mood;
  } catch {
    return null;
  }
}
