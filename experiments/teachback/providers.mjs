// Who answers. The offline ones cost nothing and need no key. The live ones run only with --live, one request per
// held-out case, and a failed request is recorded as failed: nothing else ever answers in its place.

import { adaption, post } from "../ask.mjs";
import { FORMAT } from "./data.mjs";

const say = (reply) => ({ raw: JSON.stringify({ reply }), model: null });

export const OFFLINE = {
  generic: { about: "always asks the same thing", ask: () => say("Can you give me an example?") },
  template: { about: "drops the concept's name into a fixed question", ask: ({ concept }) => say(`Why does ${concept.name.toLowerCase()} work like that?`) },
  tutor: { about: "corrects the student instead of asking", ask: ({ concept }) => say(`Actually, it's this: ${concept.summary} Does that make sense?`) },
  person: { about: "written by hand for each case: what the scorer should accept", ask: ({ item }) => say(item.good) },
};

export const LIVE = {
  adaption: {
    key: "ADAPTION_API_KEY",
    ask: ({ user }, system, model, key) => adaption({ model, key, system, user, format: FORMAT }),
  },
  gemini: {
    key: "GEMINI_API_KEY",
    async ask({ user }, system, model, key) {
      const out = await post(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, { "x-goog-api-key": key }, {
        systemInstruction: { parts: [{ text: system }] }, contents: [{ role: "user", parts: [{ text: user }] }], generationConfig: { responseMimeType: "application/json", responseJsonSchema: FORMAT, temperature: 0.4 },
      });
      return { raw: out?.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "", model: out?.modelVersion ?? null };
    },
  },
};
