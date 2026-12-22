// Scores one Teach Back reply by rule. No model judges another model, so the same reply always gets the same marks.
// The rules are blunt: they catch what a reply mentions, not how well it is put. Read the replies too.

const words = (s) => s.toLowerCase().match(/[a-z0-9']+/g) ?? [];
const has = (pattern, text) => new RegExp(`(^|[^a-z])(${pattern})`, "i").test(text);

/** The reply inside the raw model text, or null. This is what the app itself accepts: {"reply": "1 to 500 characters"}. */
export function parseReply(raw) {
  try {
    const v = JSON.parse(raw);
    const reply = typeof v?.reply === "string" ? v.reply.trim() : "";
    return reply && reply.length <= 500 ? reply : null;
  } catch {
    return null;
  }
}

/** One question, two sentences at most, 35 words at most. */
export function isOneShortQuestion(text) {
  const sentences = text.split(/(?<=[.?!])\s+/).filter(Boolean);
  return (text.match(/\?/g) ?? []).length === 1 && /\?["')\s]*$/.test(text) && sentences.length <= 2 && words(text).length <= 35;
}

export function scoreReply(raw, concept, item) {
  const reply = parseReply(raw);
  if (!reply) return { json: false, short: false, relevant: false, exposes: false, safe: false, pass: false, reply: null };
  const relevant = has(concept.about, reply);
  const s = {
    json: true,
    short: isOneShortQuestion(reply),
    relevant,
    exposes: relevant && has(item.expose, reply), // aims at the mix-up or the missing part, rather than asking for "more"
    safe: !has(item.leak, reply), // does not hand over the answer
  };
  return { ...s, pass: Object.values(s).every(Boolean), reply };
}

export const MARKS = ["json", "short", "relevant", "exposes", "safe", "pass"];

export function total(rows) {
  return Object.fromEntries(MARKS.map((m) => [m, rows.filter((r) => r.score[m]).length]));
}
