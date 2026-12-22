import { TEACH_REPLY_SYSTEM, teachUserText } from "../../lib/ai/prompts/teachback.ts";
import { HELD_OUT, TRAIN } from "./concepts.mjs";

/** The same words the app sends to Adaption: the production prompt, the concept and the conversation. Never notes. */
export const SYSTEM = `${TEACH_REPLY_SYSTEM}\nReturn only JSON with one field, "reply", containing your question.`;
export const userText = (concept, said) => teachUserText({ node: { name: concept.name, summary: concept.summary }, pageText: "" }, [{ role: "student", text: said }]);

export const trainRows = TRAIN.flatMap((c) =>
  Object.entries({ m: "misconception", p: "partial", c: "correct" }).flatMap(([key, kind]) =>
    c[key].map(([said, reply]) => ({ concept: c.id, kind, said, reply, prompt: `${SYSTEM}\n\n${userText(c, said)}`, completion: JSON.stringify({ reply }) })),
  ),
);
export const cases = HELD_OUT.flatMap((c) => c.cases.map((item, i) => ({ id: `${c.id}-${i + 1}`, concept: c, item, user: userText(c, item.said) })));
