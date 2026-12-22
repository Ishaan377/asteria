import type { TestScope } from "@/lib/testmap";

/** What a visitor said is on their test, for this tab only. */
const KEY = "asteria.sampleTest";
export function readSampleTest(): TestScope | undefined {
  try {
    const s = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as TestScope | null;
    return s && typeof s.text === "string" && Array.isArray(s.ids) ? s : undefined;
  } catch {
    return undefined;
  }
}
export function saveSampleTest(scope: TestScope | null) {
  try {
    if (scope) sessionStorage.setItem(KEY, JSON.stringify(scope));
    else sessionStorage.removeItem(KEY);
  } catch { /* storage blocked: it lasts until the page closes */ }
}
