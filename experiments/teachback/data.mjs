import { TEACH_REPLY_SYSTEM, teachUserText } from "../../lib/ai/prompts/teachback.ts";
import { HELD_OUT, TRAIN } from "./concepts.mjs";

/** The same words the app sends to Adaption: the production prompt, the concept and the conversation. Never notes. */
export const SYSTEM = TEACH_REPLY_SYSTEM;
/** The answer format the app asks for: how he took it, then his question. */
export const FORMAT = {
  type: "object", additionalProperties: false, required: ["mood", "reply"],
  properties: {
    mood: { type: "string", enum: ["curious", "puzzled", "surprised", "got it"], description: "how the student's last message landed, judged only on what it says" },
    reply: { type: "string", description: "the classmate's next message: one short question or reaction, in that mood (at most 500 characters)" },
  },
};
const MOOD = { misconception: "puzzled", partial: "curious", correct: "got it" };
export const userText = (concept, said) => teachUserText({ node: { name: concept.name, summary: concept.summary }, pageText: "" }, [{ role: "student", text: said }]);

export const trainRows = TRAIN.flatMap((c) =>
  Object.entries({ m: "misconception", p: "partial", c: "correct" }).flatMap(([key, kind]) =>
    c[key].map(([said, reply]) => ({ concept: c.id, kind, said, reply, prompt: `${SYSTEM}\n\n${userText(c, said)}`, completion: JSON.stringify({ mood: MOOD[kind], reply }) })),
  ),
);
export const cases = HELD_OUT.flatMap((c) => c.cases.map((item, i) => ({ id: `${c.id}-${i + 1}`, concept: c, item, user: userText(c, item.said) })));
