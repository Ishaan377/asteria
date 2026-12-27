"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowRight, X } from "lucide-react";
import { Classmate } from "@/components/classmate/Classmate";
import { useTab } from "@/components/shell/tabs";
import { nextMove, RIGHT, STAGES, WRONG, type Move } from "@/lib/demo/guide";
import { saveSampleTest } from "@/lib/demo/scope";
import { useSample } from "./SampleProvider";

const KEY = "asteria.guide", wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.motion === "reduce";
const remember = (on: boolean) => { try { sessionStorage.setItem(KEY, on ? "on" : "off"); } catch { /* it lasts as long as the page */ } };
const find = () => nextMove(document, window.location.pathname, new URLSearchParams(window.location.search).get("step") === "retest");

/** Whether the guided run is on, for the few places that look different then. */
const live = { on: false, heard: new Set<() => void>(), set(on: boolean) { live.on = on; live.heard.forEach((l) => l()); }, watch: (l: () => void) => (live.heard.add(l), () => void live.heard.delete(l)) };

/** Types into a box the way a person would, so everything that listens to typing hears it. */
async function type(box: HTMLTextAreaElement, text: string) {
  const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!;
  box.focus({ preventScroll: true });
  for (let i = calm() ? text.length : 2, was = box.value; ; i = Math.min(text.length, i + 2)) {
    // They took over: sent it, or typed something themselves.
    if (box.value !== was || !box.isConnected) return;
    set.call(box, was = text.slice(0, i));
    box.dispatchEvent(new Event("input", { bubbles: true }));
    if (i >= text.length) return;
    await wait(34);
  }
}

/**
 * The guided run: it rings the next thing to press, says why in a sentence, and can press it for you.
 * It opens with `/try?guide=on`, survives a reload, and only ever points at the page's own buttons.
 */
export function Guide() {
  const { send } = useSample(), open = useTab();
  const [on, setOn] = useState(false), [move, setMove] = useState<Move | null>(null), [busy, setBusy] = useState(false);
  const ring = useRef<HTMLDivElement>(null), card = useRef<HTMLElement>(null), now = useRef<Move | null>(null), typing = useRef(false), aim = useRef({ hidden: 0, tries: 0, touched: 0 });

  /** Brings what to press into view, clear of the card. True when it already was. */
  const show = useCallback(() => {
    const r = now.current?.el?.getBoundingClientRect(), H = window.innerHeight, phone = window.innerWidth < 768;
    if (!r || !card.current) return true;
    const room = phone ? H - card.current.offsetHeight - 104 : H - 40;
    if (r.top >= 66 && r.bottom <= room) return true;
    const to = Math.max(0, r.top + window.scrollY - Math.max(76, (room - r.height) / 2)), end = document.documentElement.scrollHeight - H;
    if (Math.abs(Math.min(to, end) - window.scrollY) > 4) window.scrollTo({ top: to, behavior: calm() ? "instant" : "smooth" });
    return false;
  }, []);
  const start = useCallback(() => { send({ type: "reset" }); saveSampleTest(null); remember(true); live.set(true); setOn(true); }, [send]);
  const stop = useCallback(() => { remember(false); live.set(false); setOn(false); setMove(null); now.current = null; }, []);

  useEffect(() => {
    const asked = new URLSearchParams(window.location.search).get("guide") === "on";
    const id = setTimeout(() => {
      if (asked) { start(); window.history.replaceState(null, "", window.location.pathname); }
      else try { if (sessionStorage.getItem(KEY) === "on") { live.set(true); setOn(true); } } catch { /* storage blocked */ }
    }, 0);
    const again = () => start();
    window.addEventListener("asteria:guide", again);
    return () => { clearTimeout(id); window.removeEventListener("asteria:guide", again); };
  }, [start]);

  useEffect(() => {
    if (!on) return;
    const place = () => {
      const m = now.current, box = card.current, r = m?.el?.getBoundingClientRect(), W = window.innerWidth, H = window.innerHeight, flying = document.querySelector(".travel") !== null;
      if (ring.current) {
        ring.current.dataset.off = String(!r || flying);
        ring.current.dataset.dim = String(!m?.watch);
        if (r) Object.assign(ring.current.style, { transform: `translate(${Math.round(r.left - 7)}px, ${Math.round(r.top - 7)}px)`, width: `${Math.round(r.width + 14)}px`, height: `${Math.round(r.height + 14)}px` });
      }
      if (!box) return;
      box.dataset.off = String(!m || flying);
      const w = box.offsetWidth, h = box.offsetHeight, fit = (v: number, hi: number) => Math.round(Math.max(12, Math.min(v, hi)));
      let side = "none", x = W - w - 24, y = H - h - 24;
      if (W < 768) {
        // On a phone the card sits above the tab bar, or at the top when what to press is down there.
        x = 12; y = r && r.bottom > H - h - 92 && r.top > h + 24 ? 12 : H - h - 84;
      } else if (r) {
        const keep = m?.watch?.getBoundingClientRect(), centre = fit(r.left + r.width / 2 - w / 2, W - w - 16), level = fit(r.top - 26, H - h - 12);
        const off = (cx: number, cy: number) => !keep || cx > keep.right + 6 || cx + w < keep.left - 6 || cy > keep.bottom - 2 || cy + h < keep.top + 2;
        const places: [string, number, number, boolean][] = [
          ["right", r.right + 26, level, r.right + 26 + w < W - 12], ["below", centre, r.bottom + 24, r.bottom + 24 + h < H - 8],
          ["below", centre, (keep?.bottom ?? 0) + 14, !!keep && keep.bottom > r.bottom && keep.bottom + 14 + h < H - 8], ["above", centre, r.top - 24 - h, r.top - 24 - h > 8], ["left", r.left - 26 - w, level, r.left - 26 - w > 12],
        ];
        const best = places.find(([, cx, cy, fits]) => fits && off(cx, cy)) ?? places.find(([, , , fits]) => fits);
        if (best) [side, x, y] = best;
      }
      box.dataset.side = side;
      box.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
      if (r) box.style.setProperty("--to", `${Math.round(side === "right" || side === "left" ? Math.max(26, Math.min(h - 26, r.top + r.height / 2 - y)) : Math.max(30, Math.min(w - 30, r.left + r.width / 2 - x)))}px`);
    };
    const look = () => {
      // Nothing changes under someone's eyes while a flight or the typing is still going on.
      const was = now.current, seen = typing.current || document.querySelector(".travel") ? was : find();
      // A button that isn't ready yet is not the next thing to press.
      const m = seen && seen.key !== was?.key && (seen.el as HTMLButtonElement | null)?.disabled ? was : seen;
      now.current = m;
      if (m?.key !== was?.key) { setMove(m); aim.current = { ...aim.current, hidden: 0, tries: 0 }; }
      else {
        // The page may move by itself, as when Aster answers. Follow it, but never fight someone who is scrolling.
        const a = aim.current, r = m?.el?.getBoundingClientRect(), box = card.current;
        const lost = r && box && (r.bottom < 60 || r.top > window.innerHeight - 40 || (window.innerWidth < 768 && box.getBoundingClientRect().top > 40 && r.bottom > box.getBoundingClientRect().top + 6));
        a.hidden = lost ? a.hidden + 1 : 0;
        if (a.hidden > 4 && a.tries < 3 && Date.now() - a.touched > 1600) { a.hidden = 0; a.tries++; show(); }
      }
      place();
    };
    look();
    const id = setInterval(look, 160);
    const touched = () => { aim.current.touched = Date.now(); };
    window.addEventListener("wheel", touched, { passive: true });
    window.addEventListener("touchmove", touched, { passive: true });
    window.addEventListener("scroll", place, { passive: true });
    window.addEventListener("resize", place);
    const leave = (e: KeyboardEvent) => { if (e.key === "Escape") stop(); };
    window.addEventListener("keydown", leave);
    return () => { clearInterval(id); window.removeEventListener("wheel", touched); window.removeEventListener("touchmove", touched); window.removeEventListener("scroll", place); window.removeEventListener("resize", place); window.removeEventListener("keydown", leave); };
  }, [on, stop, move, show]);

  // After the card has its new words, since they change its height.
  const key = move?.key;
  useEffect(() => { if (key) show(); }, [key, show]);

  async function doIt() {
    const m = now.current;
    if (!m || busy) return;
    setBusy(true);
    try {
      if (m.act === "restart") { start(); open("/try"); }
      else if (m.act === "type-wrong" || m.act === "type-right") { typing.current = true; await type(m.el as HTMLTextAreaElement, m.act === "type-wrong" ? WRONG : RIGHT); await wait(260); }
      else if (m.act === "answer") {
        // An answer is three presses: the option, how sure, and check. Each is ringed as it happens.
        const ask = m.key.split(":").slice(1).join(":");
        for (let i = 0; i < 3; i++) {
          const step = find();
          if (!step?.el || step.act !== "answer" || step.key.split(":").slice(1).join(":") !== ask) break;
          step.el.click();
          await wait(calm() ? 60 : 460);
        }
      } else {
        // Aster may still be answering, and then his button isn't ready yet.
        for (let i = 0; i < 25 && (m.el as HTMLButtonElement | null)?.disabled; i++) await wait(100);
        m.el?.click();
      }
      await wait(120);
    } finally { typing.current = false; setBusy(false); }
  }

  if (!on) return null;
  return (
    <>
      <div ref={ring} className="guide-ring" data-off="true" aria-hidden />
      <section ref={card} className="guide-card" data-off="true" aria-label="Guided run" aria-live="polite">
        {move && (
          <>
            <div className="flex items-center justify-between gap-3">
              <p className="flex items-center gap-2 text-sm font-semibold text-indigo"><span className="flex gap-1" aria-hidden>{STAGES.map((s, i) => <i key={s} className="guide-dot" data-on={move.end || i <= move.stage} />)}</span>{move.end ? "All five steps done" : `Step ${move.stage + 1} of 5: ${STAGES[move.stage]}`}</p>
              <button type="button" className="-m-2 grid size-10 shrink-0 place-items-center rounded-full text-muted hover:text-ink" onClick={stop} aria-label="End the guided run"><X size={18} aria-hidden /></button>
            </div>
            <div className="mt-1 flex items-end gap-3">
              <div className="min-w-0 flex-1">
                <h2 className="font-display text-[clamp(21px,2vw,25px)] font-bold leading-tight">{move.title}</h2>
                <p className="mt-1.5 leading-snug text-ink-2">{move.why}</p>
              </div>
              {move.stage !== 2 && <Classmate version="small" pose={move.end ? "gotit" : "ask"} className="guide-face -mb-4 -mr-1 h-[118px] w-[76px] shrink-0 max-sm:h-[96px] max-sm:w-[62px]" />}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {move.end
                ? <><Link href="/login" className="btn btn-primary btn-sm" onClick={stop}>Use my own notes <ArrowRight size={16} aria-hidden /></Link><button type="button" className="btn btn-soft btn-sm" onClick={stop}>Look around</button></>
                : <button type="button" className="btn btn-soft btn-sm" disabled={busy} onClick={doIt}>{move.act === "restart" ? "Start again" : move.act?.startsWith("type") ? "Type it for me" : "Do it for me"}</button>}
            </div>
          </>
        )}
      </section>
    </>
  );
}

/** The way into the guided run, for anyone who opens the sample without knowing where to start. */
export function GuideInvite() {
  const on = useSyncExternalStore(live.watch, () => live.on, () => false);
  if (on) return null;
  return (
    <section aria-label="Guided run" className="mt-5 flex items-end gap-4 rounded-[22px] bg-indigo/10 pl-5 pr-5 ring-1 ring-indigo/20 sm:items-center">
      <Classmate version="small" pose="hello" className="h-[104px] w-[67px] shrink-0 self-end" />
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-5 gap-y-2 py-4">
        <p className="min-w-40 flex-1 basis-56 text-ink-2"><strong className="block font-display text-xl text-ink">New here? I&apos;ll show you round.</strong>Three minutes, and I tell you what to press.</p>
        <button type="button" className="btn btn-primary" onClick={() => window.dispatchEvent(new Event("asteria:guide"))}>Show me, step by step</button>
      </div>
    </section>
  );
}
