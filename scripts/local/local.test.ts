import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";
import { DiagnosticSchema, FlawSchema, LessonSchema, mapForNotes, pilotForConcepts, TeachReplySchema, TeachReportSchema, XraySchema } from "@/lib/ai/schemas";
import { answer } from "./ai.mjs";
import { createDatabase } from "./database.mjs";
import { LOCAL, startLocal } from "./server.mjs";

type Database = Awaited<ReturnType<typeof createDatabase>>;
let db: Database, backend: Awaited<ReturnType<typeof startLocal>>;
const client = (key = LOCAL.anon) => createClient(backend.url, key, { auth: { persistSession: false, autoRefreshToken: false } });

beforeAll(async () => {
  db = await createDatabase();
  backend = await startLocal(db, { port: 0 });
}, 30_000);
afterAll(async () => {
  await backend.close();
  await db.close();
});

describe("the database's security rules", () => {
  it("pass every check in supabase/tests/rls.sql on a real Postgres", async () => {
    const said: string[] = [];
    await db.exec(readFileSync("supabase/tests/rls.sql", "utf8"), { onNotice: (n) => said.push(n.message ?? "") });
    expect(said.filter((s) => s.startsWith("PASS"))).toHaveLength(12);
  });
});

describe("who may reach which table", () => {
  // Breaks if a table is added without a grant: it works on an old project and is refused on a new one.
  it("is what the hosted database allows, and nothing more for someone signed out", async () => {
    const may = async (role: string) => (await db.query<{ t: string; p: string }>(
      `select relname t, concat(${["select", "insert", "update", "delete"].map((p) => `case when has_table_privilege('${role}', oid, '${p}') then '${p[0]}' end`).join(",")}) p
       from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' order by 1`)).rows;
    const by = (rows: { t: string; p: string }[], p: string) => rows.filter((r) => r.p === p).map((r) => r.t);
    const [server, student, visitor] = [await may("service_role"), await may("authenticated"), await may("anon")];
    expect(by(server, "siud")).toHaveLength(16);
    expect(by(student, "siud")).toHaveLength(12);
    expect(by(student, "s")).toEqual(["ai_cache", "pilot_runs"]);
    expect(by(student, "")).toEqual(["ai_usage", "flaw_rounds"]); // the answer keys stay on the server
    expect([by(visitor, "s"), by(visitor, "").length]).toEqual([["stacks", "subjects"], 14]);
  });
});

describe("accounts, through the same client the app uses", () => {
  it("signs up, refuses the wrong password and a second account, and signs back in", async () => {
    const a = client();
    expect((await a.auth.signUp({ email: "Ada@example.com", password: "secret-1", options: { data: { display_name: "Ada" } } })).data.session).toBeTruthy();
    expect((await a.from("profiles").select("display_name").single()).data).toEqual({ display_name: "Ada" });
    expect((await client().auth.signUp({ email: "ada@example.com", password: "secret-2" })).error?.message).toMatch(/already registered/);
    expect((await client().auth.signInWithPassword({ email: "ada@example.com", password: "wrong-one" })).error?.message).toMatch(/invalid login/i);
    expect((await client().auth.signInWithPassword({ email: "ada@example.com", password: "secret-1" })).data.user?.email).toBe("ada@example.com");
    expect((await a.auth.getClaims()).data?.claims.email).toBe("ada@example.com");
  });

  it("keeps a guest's work when they add an email", async () => {
    const g = client();
    const { data } = await g.auth.signInAnonymously();
    expect(data.user?.is_anonymous).toBe(true);
    await g.from("subjects").insert({ name: "Physics" });
    // A guest has to become an account before it can have a password, so the app does it in two steps.
    expect((await g.auth.updateUser({ email: "guest@example.com", password: "secret-3" })).error).toBeTruthy();
    expect((await g.auth.updateUser({ email: "guest@example.com" })).data.user?.is_anonymous).toBe(false);
    expect((await g.auth.updateUser({ password: "secret-3" })).error).toBeNull();
    const back = client();
    await back.auth.signInWithPassword({ email: "guest@example.com", password: "secret-3" });
    expect((await back.from("subjects").select("name")).data).toEqual([{ name: "Physics" }]);
  });

  it("lets a browser open a guest session itself and hand it to the server", async () => {
    // The same two steps as LoginForm's openGuest and the enterAsGuest action.
    const r = await fetch(`${backend.url}/auth/v1/signup`, { method: "POST", headers: { apikey: LOCAL.anon, "content-type": "application/json", origin: "http://127.0.0.1:3212" }, body: JSON.stringify({ data: {} }) });
    expect(r.headers.get("access-control-allow-origin")).toBe("http://127.0.0.1:3212");
    const { access_token, refresh_token } = await r.json(), server = client();
    expect((await server.auth.getUser(access_token)).data.user?.is_anonymous).toBe(true);
    expect((await server.auth.setSession({ access_token, refresh_token })).error).toBeNull();
    expect((await server.from("subjects").insert({ name: "Mine" })).error).toBeNull();
  });

  it("never shows one student another's work, and nothing to someone signed out", async () => {
    const [a, b] = [client(), client()];
    await a.auth.signInAnonymously();
    await b.auth.signInAnonymously();
    const { data: mine } = await a.from("subjects").insert({ name: "Private" }).select("id").single();
    expect((await b.from("subjects").select("id")).data).toEqual([]);
    expect((await b.from("subjects").update({ name: "Taken" }).eq("id", mine!.id).select("id")).data).toEqual([]);
    expect((await b.from("maps").insert({ subject_id: mine!.id, title: "x", user_id: (await a.auth.getUser()).data.user!.id })).error?.code).toBe("42501");
    expect((await client().from("subjects").select("id")).data).toEqual([]);
    expect((await client(LOCAL.service).from("subjects").select("id").eq("id", mine!.id)).data).toHaveLength(1);
  });

  it("reads related rows, filters, orders, counts and updates the way the app asks for them", async () => {
    const c = client();
    await c.auth.signInAnonymously();
    const { data: s } = await c.from("subjects").insert({ name: "Maths" }).select("id").single();
    const { data: m } = await c.from("maps").insert({ subject_id: s!.id, title: "Algebra", nodes: [{ id: "a" }] }).select("id").single();
    await c.from("mastery").upsert({ map_id: m!.id, node_id: "a", state: "gap" }, { onConflict: "user_id,map_id,node_id" });
    await c.from("mastery").upsert({ map_id: m!.id, node_id: "a", state: "green" }, { onConflict: "user_id,map_id,node_id" });
    expect((await c.from("subjects").select("name, maps(title, mastery(node_id, state))").in("id", [s!.id])).data).toEqual([{ name: "Maths", maps: [{ title: "Algebra", mastery: [{ node_id: "a", state: "green" }] }] }]);
    expect((await c.from("mastery").select("state, maps(title, nodes)").eq("node_id", "a").maybeSingle()).data).toEqual({ state: "green", maps: { title: "Algebra", nodes: [{ id: "a" }] } });
    await c.from("todos").insert([{ title: "b", due_date: "2026-12-30" }, { title: "a", due_date: "2026-12-28" }, { title: "none" }]);
    expect((await c.from("todos").select("title").eq("done", false).order("due_date", { nullsFirst: false }).limit(2)).data).toEqual([{ title: "a" }, { title: "b" }]);
    expect((await c.from("todos").select("id", { count: "exact", head: true }).is("due_date", null)).count).toBe(1);
    const server = client(LOCAL.service);
    await server.from("ai_cache").insert({ key: "k", value: { id: "it's mine" }, expires_at: "2030-01-01" });
    expect((await server.from("ai_cache").delete().eq("key", "k").eq("value->>id", "someone else's").select("key")).data).toEqual([]);
    expect((await server.from("ai_cache").delete().eq("key", "k").eq("value->>id", "it's mine").select("key")).data).toEqual([{ key: "k" }]);
    await c.from("subjects").delete().eq("id", s!.id);
    expect((await c.from("mastery").select("id")).data).toEqual([]); // gone with its subject
  });
});

describe("the stand-in for the AI", () => {
  const notes = "[page 1]\n1. Charge\nNotes on it.\n2. Current\nMore.\n\n[page 2]\n3. Voltage\nMore.\n4. Resistance\nMore.\n5. Ohm's law\nMore.";
  it("answers every kind of request in a form the app accepts", () => {
    const cases: [string, z.ZodType, string][] = [
      ["map", mapForNotes(notes), `<notes>\n${notes}\n</notes>`], ["questions", DiagnosticSchema, "Concept: Voltage"], ["lesson", LessonSchema, "Concept: Voltage"],
      ["classmate", TeachReplySchema, "Concept being explained: Voltage (energy per charge)"], ["report", TeachReportSchema, ""], ["flaw", FlawSchema, "Concept: Voltage (energy per charge)"], ["photo", XraySchema, ""],
      ["study", pilotForConcepts(new Set(["charge", "current"])), "Concepts (id: name - summary, depth 0 = most foundational):\ncharge: Charge - x (depth 0)\ncurrent: Current - x (depth 1)"],
    ];
    for (const [name, schema, text] of cases) expect(schema.safeParse(answer(z.toJSONSchema(schema), text)).error?.issues, name).toBeUndefined();
  });
  it("takes a map from the headings, and asks about the concept it was given", () => {
    expect((answer(z.toJSONSchema(mapForNotes(notes)), notes) as { nodes: { name: string }[] }).nodes.map((n) => n.name)).toEqual(["Charge", "Current", "Voltage", "Resistance", "Ohm's law"]);
    expect(JSON.stringify(answer(z.toJSONSchema(DiagnosticSchema), "Concept: Ohm's law\nSummary: x"))).toContain("on Ohm's law:");
  });
});
