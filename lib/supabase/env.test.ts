import { afterEach, describe, expect, it, vi } from "vitest";
import { accountsOn, supabaseEnv } from "./env";

afterEach(() => vi.unstubAllEnvs());
const set = (url: string, anon: string) => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", url);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", anon);
};

describe("accountsOn", () => {
  it("is on only when both public values are there, exactly when supabaseEnv would work", () => {
    for (const [url, anon] of [["", ""], ["https://example.supabase.co", ""], ["", "anon"]]) {
      set(url, anon);
      expect(accountsOn()).toBe(false);
      expect(() => supabaseEnv()).toThrow(/not configured/);
    }
    set("https://example.supabase.co", "anon");
    expect(accountsOn()).toBe(true);
    expect(supabaseEnv()).toEqual({ url: "https://example.supabase.co", anon: "anon" });
  });
});
