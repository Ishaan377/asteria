// A real Postgres, in memory or in a folder, set up the way Supabase sets one up, with this project's own migrations
// on top. The security rules that guard students' data are the real ones, run by the real engine.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";

const MIGRATIONS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../supabase/migrations");

/** The parts of a new Supabase project that the migrations rely on. */
const SUPABASE = `
  create role anon nologin noinherit;
  create role authenticated nologin noinherit;
  create role service_role nologin noinherit bypassrls;

  create schema auth;
  create table auth.users (
    id uuid primary key default gen_random_uuid(), instance_id uuid, aud text default 'authenticated', role text default 'authenticated',
    email text unique, encrypted_password text, email_confirmed_at timestamptz, raw_user_meta_data jsonb not null default '{}',
    is_anonymous boolean not null default false, created_at timestamptz not null default now(), last_sign_in_at timestamptz
  );
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(nullif(current_setting('request.jwt.claims', true), '')::json->>'sub', '')::uuid
  $$;

  create schema storage;
  create table storage.buckets (id text primary key, name text not null, public boolean not null default false);
  create table storage.objects (
    id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets, name text not null,
    created_at timestamptz not null default now(), unique (bucket_id, name)
  );
  alter table storage.objects enable row level security;
  create function storage.foldername(name text) returns text[] language sql immutable as $$
    select (string_to_array(name, '/'))[1 : cardinality(string_to_array(name, '/')) - 1]
  $$;

  grant usage on schema public, auth, storage to anon, authenticated, service_role;
  grant execute on function auth.uid() to anon, authenticated, service_role;
  grant all on storage.objects, storage.buckets to anon, authenticated, service_role;
  grant select, update, delete on auth.users to service_role;
  -- As new projects are set up now: a new table can be reached by nobody until a migration grants it.
  alter default privileges in schema public grant truncate, references, trigger on tables to anon, authenticated, service_role;
`;

/** @param {string} [folder] keep the data here; without it, everything is gone when the process ends */
export async function createDatabase(folder) {
  const db = await PGlite.create({ dataDir: folder, extensions: { pgcrypto } });
  const ready = await db.query("select 1 from pg_namespace where nspname = 'auth'");
  if (!ready.rows.length) {
    await db.exec(SUPABASE);
    for (const file of readdirSync(MIGRATIONS).sort()) await db.exec(readFileSync(path.join(MIGRATIONS, file), "utf8"));
  }
  return db;
}
