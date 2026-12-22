import { describe, expect, it } from "vitest";
import { nextStar, placeNames, type NameItem } from "./labels";

const frame = { width: 400, height: 300 };
const item = (id: string, x: number, y: number, more: Partial<NameItem> = {}): NameItem => ({ id, x, y, r: 6, w: 80, h: 16, ...more });
const box = (i: NameItem, p: { left: number; top: number }) => [p.left, p.top, p.left + i.w, p.top + i.h];
const overlap = (a: number[], b: number[]) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];

describe("placeNames", () => {
  it("puts a name under its star when there is room", () => {
    expect(placeNames([item("a", 200, 100)], frame).get("a")).toMatchObject({ side: "below", left: 160 });
  });

  // Breaks if names can be drawn over each other or over another concept's star.
  it("never overlaps names or covers another star, whatever the crowd", () => {
    const items = Array.from({ length: 40 }, (_, i) => item(`n${i}`, 20 + ((i * 73) % 360), 20 + ((i * 41) % 260)));
    const placed = placeNames(items, frame);
    const boxes = items.filter((i) => placed.has(i.id)).map((i) => [i.id, box(i, placed.get(i.id)!)] as const);
    expect(boxes.length).toBeGreaterThan(4);
    for (const [a, ba] of boxes) {
      for (const [b, bb] of boxes) if (a !== b) expect(overlap(ba, bb), `${a} over ${b}`).toBe(false);
      for (const s of items) if (s.id !== a) expect(overlap(ba, [s.x - 6, s.y - 6, s.x + 6, s.y + 6]), `${a} over star ${s.id}`).toBe(false);
    }
  });
  it("gives the first, most important name its place and moves the next one aside", () => {
    const placed = placeNames([item("first", 200, 100), item("second", 210, 118)], frame);
    expect(placed.get("first")).toBeDefined();
    expect(placed.get("second")?.side).not.toBe("above");
  });
  it("steps aside for the lit route, and still shows the name when every side is crossed", () => {
    const down: [number, number, number, number] = [200, 100, 260, 200];
    expect(placeNames([item("a", 200, 100)], frame, [], [down]).get("a")?.side).toBe("above");
    expect(placeNames([item("a", 200, 100, { last: "below" })], frame, [], [down]).get("a")?.side).toBe("above");
    const every: [number, number, number, number][] = [[200, 0, 200, 300], [0, 100, 400, 100]];
    expect(placeNames([item("a", 200, 100)], frame, [], every).get("a")?.side).toBe("below");
  });
  it("keeps names inside the frame and clear of a covered strip", () => {
    const p = placeNames([item("edge", 8, 150), item("low", 200, 285)], { ...frame, bottom: 40 });
    expect(p.get("edge")!.left).toBeGreaterThanOrEqual(4);
    expect((p.get("low")?.top ?? 0) + 16).toBeLessThanOrEqual(256);
  });
  it("keeps the side it had while that still fits", () => {
    expect(placeNames([item("a", 200, 100, { last: "right" })], frame).get("a")?.side).toBe("right");
  });
  it("always shows the concept being pointed at, even in a crowd, but not one off screen", () => {
    const crowd = [item("me", 200, 150, { must: true }), ...Array.from({ length: 30 }, (_, i) => item(`c${i}`, 150 + (i % 6) * 18, 110 + Math.floor(i / 6) * 18))];
    expect(placeNames(crowd, frame).has("me")).toBe(true);
    expect(placeNames([item("away", 900, 150, { must: true })], frame).has("away")).toBe(false);
  });
});

describe("nextStar", () => {
  const stars = [{ id: "up", x: 100, y: 20 }, { id: "right", x: 180, y: 104 }, { id: "far", x: 390, y: 100 }, { id: "down", x: 90, y: 200 }];
  it("moves to the nearest star in the arrow's direction", () => {
    const from = { x: 100, y: 100 };
    expect(nextStar(from, "ArrowUp", stars)).toBe("up");
    expect(nextStar(from, "ArrowRight", stars)).toBe("right");
    expect(nextStar(from, "ArrowDown", stars)).toBe("down");
    expect(nextStar(from, "ArrowLeft", stars)).toBeNull();
  });
});
