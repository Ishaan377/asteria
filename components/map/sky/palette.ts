import type { Mastery } from "@/lib/graph/types";

/** Star colours, for the dark sky only. On paper the same states use the --m-* tokens. */
export const STAR: Record<Mastery, string> = { untested: "#a9bfe8", green: "#74efc0", amber: "#ffc35a", gap: "#ff7596" };
export const STATE: Record<Mastery, number> = { untested: 0, green: 1, amber: 2, gap: 3 };
export const SKY = { deep: "#070918", ink: "#0d1030", indigo: "#2c3186", teal: "#17555f", rose: "#4b2350", line: "#8f9be0", route: "#9ff8d8", dust: "#b9c6f2" };

/** Shaders here work in display colour directly, so a hex on screen is the hex written down. */
export function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
