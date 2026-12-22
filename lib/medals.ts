/** Awards come only from what a student's own answers have shown. Nothing here can be earned by visiting a page. */
export type Tier = "none" | "bronze" | "silver" | "gold";
export type Medal = { tier: Tier; next: { tier: Exclude<Tier, "none">; need: number } | null };

/** Share of a subject's concepts that must be understood for each medal. Gold is every one of them. */
const SHARE = [["bronze", 0.25], ["silver", 0.6], ["gold", 1]] as const;

/** Concepts needed for a medal. One right answer on a tiny map is never enough for one. */
export function needed(tier: Exclude<Tier, "none">, total: number): number {
  const share = SHARE.find(([t]) => t === tier)![1];
  return Math.min(total, Math.max(2, Math.ceil(share * total - 1e-9)));
}

/** The medal a subject holds now, and how many more concepts the next one takes. It can slip back if a review goes badly. */
export function medalFor(understood: number, total: number): Medal {
  let tier: Tier = "none";
  if (!total) return { tier, next: null };
  for (const [t] of SHARE) {
    const need = needed(t, total);
    if (understood < need) return { tier, next: { tier: t, need: need - understood } };
    tier = t;
  }
  return { tier, next: null };
}

export type Trophy = { level: 0 | 1 | 2 | 3; mastered: number; title: string; next: { subjects: number; more: number } | null };
const LEVELS = [1, 3, 5] as const;

/** One trophy that grows: at one, three and five subjects with a gold medal. */
export function trophyFor(golds: number): Trophy {
  const level = LEVELS.filter((n) => golds >= n).length as Trophy["level"];
  const at = LEVELS.find((n) => golds < n);
  return {
    level, mastered: golds,
    title: level === 0 ? "Your first trophy" : level === 1 ? "First subject mastered" : level === 2 ? "Three subjects mastered" : "Five subjects mastered",
    next: at ? { subjects: at, more: at - golds } : null,
  };
}

export const TIER_NAME: Record<Tier, string> = { none: "No medal yet", bronze: "Bronze", silver: "Silver", gold: "Gold" };
/** "2 more for bronze", or null once a subject is gold or has no map. */
export const nextMedal = (m: Medal) => (m.next ? `${m.next.need} more for ${m.next.tier}` : null);
