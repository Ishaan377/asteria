/**
 * The asteria flight, as a small state machine with no DOM in it. The page change always starts first, on the
 * click, and the flight only covers it: nothing in here can navigate, so a flight that is skipped, interrupted
 * or slow can never open a page twice.
 */
export type Phase = "flying" | "holding" | "leaving";
export type Flight = {
  id: number;
  href: string;
  startedAt: number;
  /** The destination page has rendered underneath. */
  ready: boolean;
  /** The animation has reached the destination star. */
  landed: boolean;
  phase: Phase;
};

export type FlightEvent =
  | { type: "start"; href: string; at: number }
  | { type: "ready"; href: string }
  | { type: "landed"; id: number }
  /** Skip button, Escape, browser Back, or the safety cap. */
  | { type: "lift"; id?: number }
  | { type: "gone"; id: number };

/** Longest a flight may cover the page, however slow the destination is. */
export const FLIGHT_CAP_MS = 3200;
export const LIFT_MS = 240;

let nextId = 1;

export function flight(state: Flight | null, e: FlightEvent): Flight | null {
  switch (e.type) {
    case "start":
      if (state && state.phase !== "leaving" && state.href === e.href) return state; // a repeat click on the same step
      return { id: nextId++, href: e.href, startedAt: e.at, ready: false, landed: false, phase: "flying" };
    case "ready":
      if (!state || state.ready || state.href !== e.href) return state;
      return { ...state, ready: true, phase: state.landed ? "leaving" : state.phase };
    case "landed":
      if (!state || state.id !== e.id || state.landed) return state;
      return { ...state, landed: true, phase: state.phase === "leaving" || state.ready ? "leaving" : "holding" };
    case "lift":
      if (!state || state.phase === "leaving" || (e.id !== undefined && state.id !== e.id)) return state;
      return { ...state, phase: "leaving" };
    case "gone":
      return state?.id === e.id ? null : state;
  }
}

/** True when a click should be let through to the router; false when that same step is already on its way. */
export function mayNavigate(state: Flight | null, href: string): boolean {
  return !state || state.phase === "leaving" || state.href !== href;
}

/** 0.95 s for one link, up to 1.5 s for a long chain. */
export function flightMs(stops: number): number {
  return Math.min(1500, 950 + Math.max(0, stops - 2) * 140);
}

/** Same page, same settings: query order and an empty query don't matter. */
export function sameHref(a: string, b: string): boolean {
  const norm = (h: string) => {
    const u = new URL(h, "http://x");
    u.searchParams.sort();
    return u.pathname.replace(/\/$/, "") + "?" + u.searchParams.toString();
  };
  return norm(a) === norm(b);
}
