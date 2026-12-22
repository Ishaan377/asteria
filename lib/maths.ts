/**
 * Reading the maths in ordinary text, so "6/8" can be set as a fraction and drawn as one. Nothing here is guessed:
 * text that doesn't look like maths is left exactly as it was written.
 */

/** "9/11", "24/7" and "1/2 term" are not sums. Only text with one of these in it is treated as maths. */
const SIGNS = /[=÷×²³⁴⁵√π]|\d\s*[−–+]\s*\d|\b(fractions?|simplif\w*|slopes?|gradients?|ratios?|divid\w*|equals?|numerator|denominator|probability|solve|solving|derivatives?|differentiate|limit)\b|\d\/\d+ of\b/i;
export const looksMath = (...text: string[]) => text.some((t) => SIGNS.test(t));

export type Fraction = { n: string; d: string };
/** (a + b)/(c), (a + b)/3, dy/dx, 6/8, P/2. Units such as m/s and km/h stay as they are. */
const FRACTION = /\(([^()]{1,24})\)\/(?:\(([^()]{1,24})\)|(\d{1,4}|[a-z]\b))|\b(d[a-zA-Z])\/(d[a-zA-Z])\b|(?<![\d/.\w])(\d{1,4}|[a-zA-Z]) ?\/ ?(\d{1,4})(?![\d/]|\.\d)/g;

/** A sentence cut into plain words and fractions, in order. */
export function splitFractions(text: string): (string | Fraction)[] {
  const out: (string | Fraction)[] = [];
  let at = 0;
  for (const m of text.matchAll(FRACTION)) {
    if (m.index > at) out.push(text.slice(at, m.index));
    out.push({ n: m[1] ?? m[4] ?? m[6], d: m[2] ?? m[3] ?? m[5] ?? m[7] });
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push(text.slice(at));
  return out;
}

const RAISED: Record<string, string> = Object.fromEntries([..."0123456789+-=()n"].map((c, i) => [c, [..."⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ⁿ"][i]]));
/**
 * Maths typed on a keyboard, set the way a textbook does: x^2 to x², sqrt(9) to √9, I x R and 3 * 4 to I × R and 3 × 4.
 * Only the notation changes, never a number or a letter, and anything it can't set is left as it was typed.
 */
export function setMaths(text: string): string {
  return text
    .replace(/\bsqrt\s*\(([^()]*)\)/gi, (_, inside: string) => (/^\s*[\w.]+\s*$/.test(inside) ? `√${inside.trim()}` : `√(${inside})`))
    .replace(/(?<=[\w)])\^(?:\(([^()]{1,8})\)|\{([^{}]{1,8})\}|(-?\d+|n\b))/g, (whole, a?: string, b?: string, c?: string) => {
      const power = [...(a ?? b ?? c ?? "").replace(/[−–]/g, "-").replace(/\s/g, "")];
      return power.length && power.every((k) => k in RAISED) ? power.map((k) => RAISED[k]).join("") : whole;
    })
    .replace(/(?<=[\w)²³]) ?\* ?(?=[\w(√])/g, " × ")
    .replace(/(?<=(?:^|[\s(=])(?:\d[\d.]*|[A-Z])|\)) x (?=(?:\d|[A-Z]\b|\())/g, " × ");
}

const plain = (s: string) => s.replace(/[−–]/g, "-").trim();
/** "3/8" as numbers, or null when the text is anything more than a fraction. */
export function readFraction(text: string): { n: number; d: number } | null {
  const m = /^(\d{1,3})\s*\/\s*(\d{1,3})$/.exec(plain(text));
  return m && Number(m[2]) > 0 ? { n: Number(m[1]), d: Number(m[2]) } : null;
}
/** "−3", "0.75" or "4/3" as one number, or null. */
export function readNumber(text: string): number | null {
  const m = /^(-?\d+(?:\.\d+)?)(?:\s*\/\s*(\d+(?:\.\d+)?))?$/.exec(plain(text));
  return m && m[2] !== "0" ? Number(m[1]) / Number(m[2] ?? 1) : null;
}

export const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
export type Point2 = { x: number; y: number };
export type Bar = { n: number; d: number };
/** Two things worth drawing: a line through two points, and fractions as lengths. `pick` is the student's own answer. */
export type Figure = { kind: "line"; a: Point2; b: Point2; pick: number | null } | { kind: "bars"; given: Bar; right: Bar; pick: Bar | null };

const POINT = /\(\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\)/g;
const same = (a: Bar, b: Bar) => a.n * b.d === b.n * a.d;
const drawable = (f: Bar) => f.d <= 24 && f.n / f.d <= 3;

/** A line through the two points a text gives, when it is about steepness and small enough to draw. */
export function readLine(text: string): { a: Point2; b: Point2 } | null {
  const points = [...plain(text).matchAll(POINT)].map((m) => ({ x: Number(m[1]), y: Number(m[2]) }));
  if (points.length !== 2 || !/\b(slopes?|gradients?|steep|rise|line)\b/i.test(text)) return null;
  const [a, b] = points[0].x <= points[1].x ? points : [points[1], points[0]];
  return a.x !== b.x && b.x - a.x <= 14 && Math.abs(b.y - a.y) <= 14 && [a.x, a.y, b.x, b.y].every((v) => Math.abs(v) <= 20) ? { a, b } : null;
}

/** The picture that explains a question, if it has one. Only for use once the answer has been given: it shows the answer. */
export function figureFor(q: { prompt: string; options: { text: string; correct: boolean }[] }, pick?: string): Figure | null {
  const right = q.options.find((o) => o.correct)?.text ?? "", wrong = pick !== undefined && pick !== right ? pick : null;
  const line = readLine(q.prompt);
  if (line) {
    const slope = (line.b.y - line.a.y) / (line.b.x - line.a.x);
    if (readNumber(right) !== slope) return null;
    return { kind: "line", ...line, pick: wrong === null ? null : readNumber(wrong) };
  }
  const given = splitFractions(q.prompt).flatMap((p) => (typeof p === "string" ? [] : [readFraction(`${p.n}/${p.d}`)])), answer = readFraction(right);
  if (given.length !== 1 || !given[0] || !answer || !same(given[0], answer) || !drawable(given[0]) || !drawable(answer)) return null;
  const mine = wrong === null ? null : readFraction(wrong);
  return { kind: "bars", given: given[0], right: answer, pick: mine && drawable(mine) ? mine : null };
}

/** The numbers in a worked example that a reader can play with: its two points, or a fraction that simplifies. */
export function exampleFigure(text: string): { kind: "line"; a: Point2; b: Point2 } | { kind: "bars"; n: number; d: number; by: number } | null {
  const line = readLine(text);
  if (line) return { kind: "line", ...line };
  if (!/\bsimplif/i.test(text)) return null;
  for (const p of splitFractions(text)) {
    const f = typeof p === "string" ? null : readFraction(`${p.n}/${p.d}`), by = f ? gcd(f.n, f.d) : 1;
    if (f && by > 1 && f.n < f.d && f.d <= 24) return { kind: "bars", ...f, by };
  }
  return null;
}
