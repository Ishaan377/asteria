"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { SkipForward } from "lucide-react";
import type { Graph, Mastery } from "@/lib/graph/types";
import type { Route } from "@/lib/graph/route";
import { flight, flightMs, FLIGHT_CAP_MS, LIFT_MS, mayNavigate, sameHref, type Flight, type FlightEvent } from "@/lib/travel";
import { play } from "@/lib/sound";
import { hasWebGL, reducedMotion } from "@/components/map/effects";

export type Trip = {
  href: string;
  route: Route;
  /** The destination concept, and one line saying why the student is going there. */
  name: string;
  why: string;
  graph: Graph;
  mastery: Record<string, Mastery>;
};
type Travel = {
  /** Called as a link starts its own navigation. False means that same step is already on its way: drop the click. */
  begin(trip: Trip): boolean;
  /** The destination says it is on screen. */
  arrived(): void;
  prepare(graph: Graph, mastery: Record<string, Mastery>): void;
};

const Ctx = createContext<Travel>({ begin: () => true, arrived: () => {}, prepare: () => {} });
export const useTravel = () => useContext(Ctx);

type Engine = typeof import("./flightSky");
let engine: Engine | null = null;
let loading: Promise<void> | null = null;
const loadEngine = () => (loading ??= import("./flightSky").then((m) => void (engine = m)).catch(() => void (loading = null)));

/** How long a small "going to…" note stays once the page is there. */
const NOTE_MS = 1100;
/** A second press of the same button this soon is an accident, not a new choice. */
const REPEAT_MS = 2000;
type Wait = { href: string; from: string; at: number; done: boolean };

/**
 * Covers the change from one learning screen to the next with a flight along the student's own map. Links do their
 * own navigation, at once; this only watches. So Back, a new tab, a double click or a slow page all behave exactly
 * as they would without it.
 */
export function TravelProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<Flight | null>(null);
  const [trip, setTrip] = useState<Trip | null>(null);
  const [note, setNote] = useState<{ name: string; why: string; same: boolean; key: number } | null>(null);
  const now = useRef<Flight | null>(null);
  const waiting = useRef<Wait | null>(null);
  const timers = useRef(new Set<number>());

  const send = useCallback((e: FlightEvent) => {
    const next = flight(now.current, e);
    if (next === now.current) return next;
    now.current = next;
    setState(next);
    return next;
  }, []);
  const later = useCallback((ms: number, fn: () => void) => {
    const id = window.setTimeout(() => (timers.current.delete(id), fn()), ms);
    timers.current.add(id);
  }, []);

  const arrived = useCallback(() => {
    const w = waiting.current;
    if (!w || w.done || !sameHref(w.href, window.location.href)) return;
    w.done = true;
    // A page that is still short while it loads would otherwise keep its place by the footer and open halfway down.
    window.scrollTo({ top: 0, behavior: "instant" });
    send({ type: "ready", href: w.href });
    later(NOTE_MS, () => waiting.current === w && setNote(null));
  }, [send, later]);

  const begin = useCallback((t: Trip): boolean => {
    if (sameHref(t.href, window.location.href)) return true;
    const busy = now.current;
    if (!mayNavigate(busy, t.href)) return false;
    const last = waiting.current;
    if (last && !last.done && last.href === t.href && performance.now() - last.at < REPEAT_MS) return false;
    const wait: Wait = { href: t.href, from: window.location.pathname, at: performance.now(), done: false };
    waiting.current = wait;
    if (busy) send({ type: "gone", id: busy.id });
    // Screens that don't report for themselves count as arrived once their address has been showing for a moment.
    // Ending up somewhere else (another link, a sign-in page) calls the whole thing off.
    let there = 0;
    const watch = () => later(100, () => {
      if (waiting.current !== wait || wait.done) return;
      there = sameHref(t.href, window.location.href) ? there + 1 : 0;
      if (there > 6) return arrived();
      const lost = !there && window.location.pathname !== wait.from && window.location.pathname !== new URL(t.href, window.location.href).pathname;
      if (!lost && performance.now() - wait.at < 20_000) return watch();
      waiting.current = null;
      setNote(null);
      send({ type: "lift" });
    });
    watch();

    if (reducedMotion() || document.hidden) return true; // straight to the page
    const fly = (t.route.kind === "back" || t.route.kind === "forward") && hasWebGL() && engine;
    if (!fly) {
      setNote({ name: t.name, why: t.why, same: t.route.kind === "same", key: Date.now() });
      void loadEngine();
      return true;
    }
    setNote(null);
    setTrip(t);
    const started = send({ type: "start", href: t.href, at: performance.now() })!;
    later(FLIGHT_CAP_MS, () => {
      if (now.current?.id === started.id && now.current.phase !== "leaving") {
        send({ type: "lift", id: started.id });
        if (!wait.done) setNote({ name: t.name, why: "Still opening…", same: false, key: Date.now() });
      }
    });
    return true;
  }, [arrived, later, send]);

  const prepare = useCallback((graph: Graph, mastery: Record<string, Mastery>) => {
    if (reducedMotion() || !hasWebGL()) return;
    const idle = window.requestIdleCallback ?? ((f: () => void) => window.setTimeout(f, 300));
    void loadEngine().then(() => idle(() => {
      if (!now.current) engine?.prepareFlight(graph, mastery);
    }));
  }, []);

  // Browser Back or Forward mid-flight: get out of the way at once.
  useEffect(() => {
    const pop = () => {
      waiting.current = null;
      setNote(null);
      send({ type: "lift" });
    };
    const all = timers.current;
    window.addEventListener("popstate", pop);
    return () => {
      window.removeEventListener("popstate", pop);
      all.forEach((id) => window.clearTimeout(id));
      engine?.dropFlightSky();
    };
  }, [send]);

  const value = useMemo(() => ({ begin, arrived, prepare }), [begin, arrived, prepare]);
  return (
    <Ctx value={value}>
      {children}
      {state && trip && <Overlay key={state.id} flight={state} trip={trip} send={send} />}
      {!state && note && (
        <div key={note.key} className="travel-note" role="status">
          <span className="travel-star" aria-hidden />
          <span className="min-w-0"><strong className="block font-display text-lg font-bold leading-tight">{note.name}</strong>{note.why && <span className="block text-sm text-[#c3cbef]">{note.why}</span>}</span>
        </div>
      )}
    </Ctx>
  );
}

function Overlay({ flight: f, trip, send }: { flight: Flight; trip: Trip; send: (e: FlightEvent) => Flight | null }) {
  const stage = useRef<HTMLDivElement>(null);
  const skip = useRef<HTMLButtonElement>(null);
  const hush = useRef<() => void>(() => {});
  const [slow, setSlow] = useState(false);
  const { id, phase } = f;
  const up = trip.route.kind === "forward";

  useEffect(() => {
    if (!stage.current || !engine) return send({ type: "lift", id }), undefined;
    skip.current?.focus({ preventScroll: true });
    const ms = flightMs(trip.route.ids.length);
    let landed = false;
    const quiet = play("travel", { ms, up });
    hush.current = quiet;
    let end = () => {};
    try {
      end = engine.launch(stage.current, trip.graph, trip.mastery, trip.route.ids, ms, () => {
        landed = true;
        play("arrive");
        send({ type: "landed", id });
      });
    } catch {
      send({ type: "lift", id }); // no graphics after all: just show the page
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") send({ type: "lift", id });
    };
    window.addEventListener("keydown", onKey);
    const wait = window.setTimeout(() => setSlow(true), ms + 500);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.clearTimeout(wait);
      if (!landed) quiet();
      end();
    };
  }, [id, trip, up, send]);

  useEffect(() => {
    if (phase !== "leaving") return;
    if (!f.landed) hush.current(); // skipped: the sound stops with the picture
    const t = window.setTimeout(() => {
      send({ type: "gone", id });
      // The link that was clicked is gone; put the reader at the top of the new screen.
      const h = document.querySelector<HTMLElement>("#main h1");
      if (h && (!document.activeElement || document.activeElement === document.body || document.activeElement === skip.current)) {
        h.tabIndex = -1;
        h.focus({ preventScroll: true });
      }
    }, LIFT_MS);
    return () => window.clearTimeout(t);
  }, [phase, f.landed, id, send]);

  return (
    <div className="travel" data-phase={phase} data-sky-frame>
      <div ref={stage} className="absolute inset-0" />
      <div className="travel-caption" role="status">
        <p className="text-sm font-bold text-[#b6fbe2]">{up ? "Heading back up" : "Tracing it back"}</p>
        <p className="font-display text-[clamp(34px,6vw,68px)] font-bold leading-[0.95] tracking-[-0.035em] [overflow-wrap:anywhere]">{trip.name}</p>
        <p className="mt-2 max-w-[34em] text-[1.05rem] text-[#dfe5fb]">{trip.why}</p>
        {slow && phase === "holding" && <p className="mt-1 text-sm text-[#c3cbef]">Opening it now…</p>}
      </div>
      <button ref={skip} data-over-sky className="sky-btn travel-skip" onClick={() => send({ type: "lift", id })}><SkipForward size={18} aria-hidden /> Skip</button>
    </div>
  );
}
