import { describe, expect, it } from "vitest";
import { isDailyQuota, modelChain } from "./models";

describe("modelChain", () => {
  // Breaks if the app stops falling back, or waits on a slow model with 20 questions a day before trying a Lite one.
  it("puts the main model first, then the fallbacks, Lite ones before the rest", () => {
    const chain = modelChain({});
    expect(chain[0]).toBe("gemini-3.8-flash");
    expect(chain.slice(1, 3).every((m) => m.endsWith("-lite"))).toBe(true);
    expect(new Set(chain).size).toBe(6);
    expect(modelChain({ GEMINI_MODEL: "gemini-3.5-flash-lite" }).slice(0, 2)).toEqual(["gemini-3.5-flash-lite", "gemini-3.1-flash-lite"]);
  });

  it("follows GEMINI_MODEL and GEMINI_FALLBACK_MODELS, without repeats or blanks", () => {
    expect(modelChain({ GEMINI_MODEL: "m1", GEMINI_FALLBACK_MODELS: " m2, m1 ,, m3 " })).toEqual(["m1", "m2", "m3"]);
  });

  // Breaks if there's no way to turn the fallback off (for example, to test one model alone).
  it("turns the fallback off when GEMINI_FALLBACK_MODELS is empty", () => {
    expect(modelChain({ GEMINI_MODEL: "m1", GEMINI_FALLBACK_MODELS: "" })).toEqual(["m1"]);
  });
});

describe("isDailyQuota", () => {
  const quota = (id: string, status = 429) => Object.assign(new Error(`{"error":{"code":429,"details":[{"violations":[{"quotaId":"${id}"}]}]}}`), { status });

  // Breaks if a model that is out for the day keeps being asked, or a per-minute limit is mistaken for a day-long one.
  it("recognises the per-day free quota, and nothing else", () => {
    expect(isDailyQuota(quota("GenerateRequestsPerDayPerProjectPerModel-FreeTier"))).toBe(true);
    expect(isDailyQuota(quota("GenerateRequestsPerMinutePerProjectPerModel-FreeTier"))).toBe(false);
    expect(isDailyQuota(quota("GenerateRequestsPerDayPerProjectPerModel-FreeTier", 503))).toBe(false);
    expect(isDailyQuota(null)).toBe(false);
  });
});
