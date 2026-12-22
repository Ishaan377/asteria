// Who answers. The offline ones cost nothing and need no key. The live ones run only with --live, one request per
// held-out case, and a failed request is recorded as failed: nothing else ever answers in its place.

const say = (reply) => ({ raw: JSON.stringify({ reply }), model: null });

export const OFFLINE = {
  generic: { about: "always asks the same thing", ask: () => say("Can you give me an example?") },
  template: { about: "drops the concept's name into a fixed question", ask: ({ concept }) => say(`Why does ${concept.name.toLowerCase()} work like that?`) },
  tutor: { about: "corrects the student instead of asking", ask: ({ concept }) => say(`Actually, it's this: ${concept.summary} Does that make sense?`) },
  person: { about: "written by hand for each case: what the scorer should accept", ask: ({ item }) => say(item.good) },
};

async function post(url, headers, body) {
  const res = await fetch(url, { method: "POST", redirect: "error", signal: AbortSignal.timeout(30_000), headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export const LIVE = {
  adaption: {
    key: "ADAPTION_API_KEY",
    async ask({ user }, system, model, key) {
      const out = await post("https://api.prod.adaptionlabs.ai/api/v1/chat/completions", { Authorization: `Bearer ${key}` }, {
        model, store: false, max_tokens: 1024, response_format: { type: "json_object" },
        messages: [{ role: "system", content: system }, { role: "user", content: user }],
      });
      return { raw: out?.choices?.[0]?.message?.content ?? "", model: out?.model ?? null };
    },
  },
  gemini: {
    key: "GEMINI_API_KEY",
    async ask({ user }, system, model, key) {
      const out = await post(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, { "x-goog-api-key": key }, {
        systemInstruction: { parts: [{ text: system }] }, contents: [{ role: "user", parts: [{ text: user }] }], generationConfig: { responseMimeType: "application/json" },
      });
      return { raw: out?.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "", model: out?.modelVersion ?? null };
    },
  },
};
