import { describe, expect, it } from "vitest";
import { flight, flightMs, mayNavigate, sameHref, type Flight, type FlightEvent } from "./travel";

const run = (...events: ((s: Flight | null) => FlightEvent)[]) => events.reduce<Flight | null>((s, e) => flight(s, e(s)), null);
const start = (href = "/a") => () => ({ type: "start", href, at: 0 }) as const;
const ready = (href = "/a") => () => ({ type: "ready", href }) as const;
const landed = (s: Flight | null) => ({ type: "landed", id: s!.id }) as const;
const lift = () => ({ type: "lift" }) as const;

describe("flight", () => {
  it("lifts as soon as it has landed and the page is there, in either order", () => {
    expect(run(start(), ready())?.phase).toBe("flying");
    expect(run(start(), ready(), landed)?.phase).toBe("leaving");
    expect(run(start(), landed)?.phase).toBe("holding");
    expect(run(start(), landed, ready())?.phase).toBe("leaving");
  });

  // Breaks if a fast second click opens the page twice or restarts the animation.
  it("ignores a repeat click on the step already under way", () => {
    const first = run(start())!;
    expect(mayNavigate(first, "/a")).toBe(false);
    expect(flight(first, { type: "start", href: "/a", at: 50 })).toBe(first);
  });
  it("lets a different step replace it, and ignores news about the old one", () => {
    const first = run(start())!;
    expect(mayNavigate(first, "/b")).toBe(true);
    const second = flight(first, { type: "start", href: "/b", at: 50 })!;
    expect(second.id).not.toBe(first.id);
    expect(flight(second, { type: "landed", id: first.id })).toBe(second);
    expect(flight(second, { type: "ready", href: "/a" })).toBe(second);
    expect(flight(second, { type: "gone", id: first.id })).toBe(second);
  });

  // Breaks if skipping, Back or the cap can leave the overlay on screen.
  it("always ends once lifted, whatever arrives late", () => {
    const lifted = run(start(), lift)!;
    expect(lifted.phase).toBe("leaving");
    expect(flight(lifted, { type: "landed", id: lifted.id })?.phase).toBe("leaving");
    expect(flight(lifted, { type: "ready", href: "/a" })?.phase).toBe("leaving");
    expect(flight(lifted, { type: "gone", id: lifted.id })).toBeNull();
  });
  it("can fly to the same place again after it has ended", () => {
    const lifted = run(start(), lift)!;
    expect(mayNavigate(lifted, "/a")).toBe(true);
    expect(flight(lifted, { type: "start", href: "/a", at: 9 })?.phase).toBe("flying");
  });
  it("does nothing when there is no flight", () => {
    for (const e of [{ type: "ready", href: "/a" }, { type: "landed", id: 1 }, { type: "lift" }, { type: "gone", id: 1 }] as FlightEvent[]) expect(flight(null, e)).toBeNull();
  });
});

describe("flightMs", () => {
  it("stays between 0.9 and 1.5 seconds however long the route", () => {
    for (const stops of [1, 2, 3, 5, 9, 40]) {
      expect(flightMs(stops)).toBeGreaterThanOrEqual(900);
      expect(flightMs(stops)).toBeLessThanOrEqual(1500);
    }
    expect(flightMs(4)).toBeGreaterThan(flightMs(2));
  });
});

describe("sameHref", () => {
  it("matches a page whatever the order of its settings, and tells a retest from a diagnosis", () => {
    expect(sameHref("/m/lesson?node=a&target=b", "/m/lesson?target=b&node=a")).toBe(true);
    expect(sameHref("/m/", "/m?")).toBe(true);
    expect(sameHref("/m/rootcause?node=a", "/m/rootcause?node=a&step=retest")).toBe(false);
  });
});
