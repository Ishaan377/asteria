import { liveDeps } from "@/lib/ai/live";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { supabaseEnv } from "@/lib/supabase/env";

const TABLES = ["profiles", "subjects", "materials", "maps", "mastery", "events"];
const works = (check: () => Promise<boolean>) => check().catch(() => false);

/** One tiny real question, so "yes" means the AI answers from this server. Asked at most once an hour, however often this page is opened. */
async function aiAnswers(): Promise<{ ai: boolean; aiStatus?: number }> {
  const { store, models, generate } = liveDeps(), key = "health:ai";
  const known = (await store.cacheGet(key).catch(() => undefined)) as { ai: boolean; aiStatus?: number } | undefined;
  if (known) return known;
  let found: { ai: boolean; aiStatus?: number } = { ai: false };
  for (const model of models.slice(0, 2)) {
    try {
      const { text } = await generate({
        model, system: "Reply in JSON.", parts: [{ text: "Is 2 + 2 equal to 4?" }], timeoutMs: 12_000, signal: AbortSignal.timeout(12_000),
        jsonSchema: { type: "object", properties: { yes: { type: "boolean" } }, required: ["yes"] },
      });
      found = { ai: Boolean(text) };
    } catch (e) {
      // The number says why: 503 busy, 429 out of today's allowance, 400 or 403 refused.
      found = { ai: false, aiStatus: (e as { status?: number } | null)?.status };
    }
    if (found.ai) break;
  }
  await store.cacheSet(key, found, found.ai ? 1 : 1 / 12).catch(() => {});
  return found;
}

/**
 * Whether the three things Asteria needs are up: yes or no, and nothing about anyone. For a look when a student says
 * it's broken; a daily visit (vercel.json) also keeps a free database from being paused in a quiet week.
 */
export async function GET() {
  const signal = AbortSignal.timeout(8000);
  const [accounts, database, answered] = await Promise.all([
    works(async () => {
      const { url, anon } = supabaseEnv();
      const { external } = await (await fetch(`${url}/auth/v1/settings`, { headers: { apikey: anon }, signal })).json();
      return Boolean(external?.email && external?.anonymous_users);
    }),
    works(async () => {
      const admin = createAdminSupabase();
      const reads = await Promise.all(TABLES.map((table) => admin.from(table).select("*", { count: "exact", head: true }).abortSignal(signal)));
      return reads.every((r) => !r.error);
    }),
    aiAnswers().catch(() => ({ ai: false })),
  ]);
  const ok = accounts && database && answered.ai;
  return Response.json({ ok, accounts, database, ...answered }, { status: ok ? 200 : 503, headers: { "cache-control": "public, max-age=0, s-maxage=60" } });
}
