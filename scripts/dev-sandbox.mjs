// Runs the app on a loopback port with every hosted service switched off, so a local preview can never reach the
// real database or spend an AI request, whatever .env.local holds. Next keeps a variable that is already set, even
// when it is empty, so blanking them here wins over the file.
//
//   node scripts/dev-sandbox.mjs [port] [--prod]
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const OFF = [
  "NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_DB_URL",
  "GEMINI_API_KEY", "ADAPTION_API_KEY", "OPENROUTER_API_KEY",
];
const args = process.argv.slice(2);
const port = args.find((a) => /^\d+$/.test(a)) ?? "3210";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const env = { ...process.env, ...Object.fromEntries(OFF.map((k) => [k, ""])) };

const child = spawn(
  process.execPath,
  [path.join(root, "node_modules/next/dist/bin/next"), args.includes("--prod") ? "start" : "dev", "-H", "127.0.0.1", "-p", port],
  { cwd: root, env, stdio: "inherit" },
);
child.on("exit", (code) => process.exit(code ?? 0));
for (const s of ["SIGINT", "SIGTERM"]) process.on(s, () => child.kill(s));
