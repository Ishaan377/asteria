// One request at a time to an AI's API, for the experiments. Nothing here retries a failure or asks anyone else instead.

export async function post(url, headers, body) {
  for (let tries = 0; ; tries++) {
    const res = await fetch(url, { method: "POST", redirect: "error", signal: AbortSignal.timeout(30_000), headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) });
    if (res.ok) return res.json();
    // A limit of requests a minute says nothing about the answer. Wait for the next minute; any other failure counts.
    if (res.status !== 429 || tries === 2) throw new Error(`HTTP ${res.status}`);
    await new Promise((r) => setTimeout(r, 1000 * Math.min(60, Number(res.headers.get("retry-after")) || 20) + 500));
  }
}

/** The same settings the app uses (lib/ai/adaption.ts). Returns the raw text and the model that says it wrote it. */
export async function adaption({ model, system, user, format, key, temperature = 0.4 }) {
  const out = await post("https://api.prod.adaptionlabs.ai/api/v1/chat/completions", { Authorization: `Bearer ${key}` }, {
    model, store: false, reasoning_effort: "none", temperature, max_completion_tokens: 2000,
    response_format: { type: "json_schema", json_schema: { name: "asteria", strict: true, schema: format } },
    messages: [{ role: "system", content: system }, { role: "user", content: user }],
  });
  return { raw: out?.choices?.[0]?.message?.content ?? "", model: out?.model ?? null };
}

/** Command-line options shared by the experiments: `--model <id>` and the `--live` that allows real requests. */
export function live(args, requests) {
  const model = args.includes("--model") ? args[args.indexOf("--model") + 1] : undefined, key = process.env.ADAPTION_API_KEY;
  if (!model) throw new Error("Name the model with --model.");
  if (!args.includes("--live")) throw new Error(`This would send ${requests} requests to Adaption. Add --live to go ahead.`);
  if (!key) throw new Error("ADAPTION_API_KEY is not set.");
  return { model, key, file: model.replace(/[^a-z0-9.-]+/gi, "_") };
}
