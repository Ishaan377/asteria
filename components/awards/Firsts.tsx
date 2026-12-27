"use client";

import { useEffect, useRef, useState } from "react";
import { BookOpenText, CalendarClock, ClipboardCheck, Hammer, Megaphone, Milestone, Search, type LucideIcon } from "lucide-react";
import { MILESTONES, type MilestoneId } from "@/lib/milestones";

const ICON: Record<MilestoneId, LucideIcon> = { fixed: Hammer, full: Milestone, taught: Megaphone, pages: BookOpenText, caught: Search, ready: ClipboardCheck, kept: CalendarClock };
/** Which ones a student has already watched being earned. The sample forgets with its tab. */
const SEEN = "asteria.firsts";

/** Firsts worth marking. One that is new since the last visit lights up in front of you, once. */
export function Firsts({ won, sample = false }: { won: Record<MilestoneId, boolean>; sample?: boolean }) {
  const box = useRef<HTMLElement>(null), [fresh, setFresh] = useState<MilestoneId[]>([]), have = MILESTONES.filter((m) => won[m.id]).map((m) => m.id).join(" ");
  useEffect(() => {
    // Not before they are on screen, or nobody would see it.
    const near = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      near.disconnect();
      try {
        const store = sample ? window.sessionStorage : window.localStorage, seen = (store.getItem(SEEN) ?? "").split(" "), now = have.split(" ").filter(Boolean) as MilestoneId[];
        setFresh(now.filter((m) => !seen.includes(m)));
        store.setItem(SEEN, have);
      } catch { /* Storage is blocked: they are simply there. */ }
    }, { threshold: 0.4 });
    near.observe(box.current!);
    return () => near.disconnect();
  }, [have, sample]);
  return (
    <section ref={box} aria-labelledby="firsts-h" className="mt-12">
      <h2 id="firsts-h" className="text-2xl font-bold">Firsts</h2>
      <ul className="mt-5 grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-4 xl:grid-cols-7">
        {MILESTONES.map((m) => {
          const Icon = ICON[m.id], done = won[m.id], at = fresh.indexOf(m.id);
          return (
            <li key={m.id}>
              <span className={`first ${done ? "first-done" : ""} ${at >= 0 ? "first-new" : ""}`} style={{ "--at": at } as React.CSSProperties} aria-hidden><Icon size={26} strokeWidth={1.9} />{at >= 0 && Array.from({ length: 8 }, (_, i) => <i key={i} style={{ "--turn": `${i * 45}deg` } as React.CSSProperties} />)}</span>
              <p className="mt-3 font-display text-lg font-semibold leading-tight">{m.title}<span className="sr-only">{done ? ", earned" : ", not yet"}</span></p>
              <p className="mt-1 text-sm text-ink-2">{done ? "Done." : m.how}</p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
