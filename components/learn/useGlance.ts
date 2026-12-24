"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { sayable, stillTrue, type Glance } from "@/lib/glance";

export type Look = (said: string) => Promise<Glance | null>;

const KEY = "asteria.reacting", CHANGED = "asteria-reacting";
const wanted = () => { try { return localStorage.getItem(KEY) !== "no"; } catch { return true; } };
const follow = (update: () => void) => {
  const events = [CHANGED, "storage"];
  events.forEach((e) => window.addEventListener(e, update));
  return () => events.forEach((e) => window.removeEventListener(e, update));
};
/** Whether this person lets Aster read along before they press Send. Kept on this device. */
export function useReacting(): [boolean, (on: boolean) => void] {
  return [useSyncExternalStore(follow, wanted, () => true), (on) => {
    try { localStorage.setItem(KEY, on ? "yes" : "no"); } catch {}
    window.dispatchEvent(new Event(CHANGED));
  }];
}

/** Asks the app's AI how the words so far are landing. Never an error: with no answer he keeps listening. */
export async function askGlance(body: { concept: string; said: string; asked: string }): Promise<Glance | null> {
  const res = await fetch("/api/ai/glance", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  return res.ok ? (await res.json()).mood : null;
}

/** After a full stop he takes a moment; mid-sentence he waits for a real pause. Never two looks within `REST`. */
const FULL_STOP = 250, PAUSE = 1_100, REST = 2_500;

/** Aster's face while someone is still explaining, or null while he is just listening. Leave `look` out to turn it off. */
export function useGlance(text: string, look?: Look): Glance | null {
  const [seen, setSeen] = useState<{ said: string; mood: Glance } | null>(null);
  const latest = useRef(look), asked = useRef(""), at = useRef(0), turn = useRef(0), on = Boolean(look);
  useEffect(() => { latest.current = look; });
  useEffect(() => {
    if (!on || !text.trim()) {
      // An answer still on its way belongs to words that are gone.
      turn.current++;
      asked.current = "";
      return;
    }
    const go = (paused: boolean) => {
      const said = sayable(text, paused);
      if (!said || said === asked.current) return;
      asked.current = said;
      at.current = Date.now();
      const mine = ++turn.current;
      latest.current?.(said).then((mood) => { if (mine === turn.current && mood) setSeen({ said, mood }); }, () => {});
    };
    const rest = Math.max(0, REST - (Date.now() - at.current));
    const timers = [window.setTimeout(go, Math.max(FULL_STOP, rest), false), window.setTimeout(go, Math.max(PAUSE, rest), true)];
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [text, on]);
  return on ? stillTrue(seen, text) : null;
}
