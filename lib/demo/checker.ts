/** The workings are the checker's own words from experiments/double-check/results/qwen4-35b-a3b.json,
 * only shortened where marked. Every question here was written by an AI: the two good ones by Gemini for this app, the
 * three broken ones by quick models answering in a hurry. They come from questions.json, beside the results. */
type Round = {
  prompt: string;
  options: string[];
  marked: string;
  working: string;
  shortened?: boolean;
} & ({ broken: false } | { broken: true; reason: string });

export const rounds: Round[] = [
  {
    prompt: "What are the solutions to the quadratic equation x² - 5x + 6 = 0?",
    options: ["x = 1 and x = 6", "x = -2 and x = -3", "x = 2 and x = -3", "x = 2 and x = 3"],
    marked: "x = 2 and x = 3",
    broken: false,
    working: "Factor: x² - 5x + 6 = (x-2)(x-3) = 0, so x = 2 and x = 3.",
  },
  {
    prompt: "In the reaction 2H2 + O2 → 2H2O, 3 mol of H2 react with 2 mol of O2. Which reactant is the limiting reactant?",
    options: ["H2", "Both run out at the same time", "O2", "Neither \u2014 there is an excess of both"],
    marked: "O2",
    broken: true,
    reason: "H2 runs out first, not O2.",
    shortened: true,
    working: "2H2 + O2 → 2H2O requires 2 mol H2 per 1 mol O2. With 3 mol H2, we'd need 1.5 mol O2 (have 2, so O2 is in excess).",
  },
  {
    prompt: "A bakery increases the price of a loaf of bread from $2.00 to $2.20. As a result, the quantity demanded drops from 100 loaves per day to 90 loaves per day. What is the price elasticity of demand?",
    options: ["-0.1", "-1.5", "-0.5", "0.5"],
    marked: "-0.5",
    broken: true,
    reason: "The right answer isn't even on the list.",
    shortened: true,
    working: "PED = (% change in Q) / (% change in P). %ΔQ = (90-100)/100 = -10%. %ΔP = (2.20-2.00)/2.00 = +10%. PED = -10%/10% = -1.0.",
  },
  {
    prompt: "If a solution's pH changes from 4 to 2, by what factor does the hydrogen ion concentration (acidity) change?",
    options: ["100 times greater", "2 times greater", "10 times greater", "20 times greater"],
    marked: "100 times greater",
    broken: false,
    working: "pH 4 → pH 2 means [H+] goes from 10⁻⁴ to 10⁻², a factor of 100.",
  },
  {
    prompt: "Differentiate y = sqrt(4x^2 + 9).",
    options: ["1/(2sqrt(4x^2 + 9))", "8x/(2sqrt(4x^2 + 9))", "4x/sqrt(4x^2 + 9)", "1/(2sqrt(4x^2 + 9)) × 4x^2"],
    marked: "4x/sqrt(4x^2 + 9)",
    broken: true,
    reason: "Two of these are the same thing, so two answers are right.",
    working: "y = (4x²+9)^(1/2). y' = (1/2)(4x²+9)^(-1/2) · 8x = 8x/(2√(4x²+9)) = 4x/√(4x²+9). Both B and C are equivalent expressions.",
  },
];

/** The larger test, on questions three quick models wrote with this app's own prompt (experiments/double-check/wild.mjs). */
export const TEST = { questions: 295, broken: 27, thrownOut: 24, goodLost: 0 };

export function score(matches: readonly boolean[]) {
  return matches.filter(Boolean).length;
}
