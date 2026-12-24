import { liveDeps } from "@/lib/ai/live";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { supabaseEnv } from "@/lib/supabase/env";

const TABLES = ["profiles", "subjects", "materials", "maps", "mastery", "events"];
const works = (check: () => Promise<boolean>) => check().catch(() => false);

type Answers = { ai: boolean; google: boolean; adaption?: boolean; googleStatus?: number; adaptionStatus?: number };

/** One tiny real question to each company, so "yes" means it answers from this server. Asked at most once an hour, however often this page is opened. */
async function aiAnswers(): Promise<Answers> {
  const { store, models, standIn, generate } = liveDeps(), key = "health:ai:v2";
  const known = (await store.cacheGet(key).catch(() => undefined)) as Answers | undefined;
  if (known) return known;
  // The number says why not: 503 busy, 429 out of today's allowance, 400 to 403 refused.
  const asks = async (list: string[]) => {
    let status: number | undefined;
    for (const model of list) {
      try {
        const { text } = await generate({
          model, system: "Reply in JSON.", parts: [{ text: "Is 2 + 2 equal to 4?" }], timeoutMs: 12_000, signal: AbortSignal.timeout(12_000),
          jsonSchema: { type: "object", properties: { yes: { type: "boolean" } }, required: ["yes"] },
        });
        if (text) return { ok: true };
      } catch (e) {
        status = (e as { status?: number } | null)?.status;
      }
    }
    return { ok: false, status };
  };
  const [google, adaption] = await Promise.all([asks(models.slice(0, 2)), standIn ? asks([standIn]) : undefined]);
  // One of them is enough for a student to carry on.
  const found: Answers = { ai: google.ok || Boolean(adaption?.ok), google: google.ok, googleStatus: google.status, ...(adaption && { adaption: adaption.ok, adaptionStatus: adaption.status }) };
  await store.cacheSet(key, found, google.ok && adaption?.ok !== false ? 1 : 1 / 12).catch(() => {});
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
