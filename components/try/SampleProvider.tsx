"use client";

import { createContext, useCallback, useContext, useMemo, useSyncExternalStore } from "react";
import { demoGraph } from "@/lib/demo/calculus";
import { EMPTY, readSession, record, type SampleEvent, type SampleSession } from "@/lib/demo/session";

/** The visitor's sample session: this tab only, gone when it closes. */
const KEY = "asteria.sample";
const listeners = new Set<() => void>();
let held: SampleSession | null = null;

function current(): SampleSession {
  if (!held) {
    try {
      held = readSession(sessionStorage.getItem(KEY), demoGraph);
    } catch {
      held = EMPTY; // storage blocked: the session lasts as long as the page
    }
  }
  return held;
}
function send(e: SampleEvent) {
  held = record(current(), e);
  try {
    sessionStorage.setItem(KEY, JSON.stringify(held));
  } catch { /* storage blocked or full */ }
  listeners.forEach((l) => l());
}
const watch = (l: () => void) => (listeners.add(l), () => void listeners.delete(l));

type Sample = {
  session: SampleSession;
  /** False until the browser has read the saved session: diagnoses must not start from an empty one by mistake. */
  ready: boolean;
  send: (e: SampleEvent) => void;
};
const Ctx = createContext<Sample | null>(null);

export function SampleProvider({ children }: { children: React.ReactNode }) {
  const session = useSyncExternalStore(watch, current, () => EMPTY);
  const ready = useSyncExternalStore(watch, () => true, () => false);
  const tell = useCallback((e: SampleEvent) => send(e), []);
  const value = useMemo(() => ({ session, ready, send: tell }), [session, ready, tell]);
  return <Ctx value={value}>{children}</Ctx>;
}
export function useSample(): Sample {
  const s = useContext(Ctx);
  if (!s) throw new Error("useSample needs SampleProvider");
  return s;
}
