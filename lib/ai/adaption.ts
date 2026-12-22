import "server-only";
import type { GenerateRequest, ModelReply } from "./client";

export async function teachReply(req: GenerateRequest, key: string, model: string): Promise<ModelReply> {
  const [part] = req.parts;
  if (req.parts.length !== 1 || !part || !("text" in part)) throw new Error("Expected one Teach Back prompt");
  const response = await fetch("https://api.prod.adaptionlabs.ai/api/v1/chat/completions", {
    method: "POST",
    redirect: "error",
    cache: "no-store",
    signal: req.signal,
    headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      store: false,
      max_tokens: 1024,
      messages: [
        { role: "system", content: req.system + '\nReturn only JSON with one field, "reply", containing your question.' },
        { role: "user", content: part.text },
      ],
      response_format: { type: "json_object" },
    }),
  });
  if (!response.ok) throw Object.assign(new Error("Adaption request failed"), { status: response.status });
  const choice = (await response.json())?.choices?.[0];
  if (choice?.finish_reason === "content_filter" || choice?.message?.refusal) return { blocked: true, text: undefined };
  const text = choice?.message?.content;
  return { text: choice?.finish_reason === "stop" && typeof text === "string" ? text : undefined };
}
