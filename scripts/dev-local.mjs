// The whole app with accounts, on this computer only: a real Postgres with the project's own schema and security rules,
// a stand-in for Supabase in front of it, and Next.js pointed at both. No hosted database is touched.
//
//   node scripts/dev-local.mjs [port] [--prod] [--build] [--keep] [--no-ai | --fake-ai]
//
// --prod serves the last `npm run build` made with the same settings (add --build to make one first)
// --keep saves the data in .local-data between runs
// --no-ai blanks the AI keys as well; --fake-ai answers with a local stand-in instead of a model
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { startAI } from "./local/ai.mjs";
import { createDatabase } from "./local/database.mjs";
import { LOCAL, startLocal } from "./local/server.mjs";

const args = process.argv.slice(2), has = (flag) => args.includes(flag);
const port = args.find((a) => /^\d+$/.test(a)) ?? "3000";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const fake = has("--fake-ai") ? await startAI() : null;
const env = {
  ...process.env,
  NEXT_PUBLIC_SUPABASE_URL: LOCAL.url, NEXT_PUBLIC_SUPABASE_ANON_KEY: LOCAL.anon, SUPABASE_SERVICE_ROLE_KEY: LOCAL.service, SUPABASE_DB_URL: "",
  ...(has("--no-ai") || fake ? { GEMINI_API_KEY: fake ? "local" : "", ADAPTION_API_KEY: "", OPENROUTER_API_KEY: "" } : {}),
  ...(fake ? { GOOGLE_GEMINI_BASE_URL: fake.url } : {}),
};
const next = (...command) => spawn(process.execPath, [path.join(root, "node_modules/next/dist/bin/next"), ...command], { cwd: root, env, stdio: "inherit" });

const backend = await startLocal(await createDatabase(has("--keep") ? path.join(root, ".local-data") : undefined));
console.log(`Local database and sign-in ready at ${backend.url}`);
if (has("--build")) {
  const code = await new Promise((done) => next("build").on("exit", done));
  if (code) process.exit(code);
}
const child = next(has("--prod") ? "start" : "dev", "-H", "127.0.0.1", "-p", port);
child.on("exit", (code) => process.exit(code ?? 0));
for (const s of ["SIGINT", "SIGTERM"]) process.on(s, () => child.kill(s));
