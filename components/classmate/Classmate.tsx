"use client";

import { useEffect, useRef, useState } from "react";
import { reducedMotion, watchMotion } from "@/components/map/effects";
import { Actor, type PoseName } from "./actor";
import { asked, inSolid, tooSlow, watchSolid } from "./capable";
import { Flat, type Puppet } from "./Flat";
import { Model } from "./Model";

/**
 * Him, alive: hold a pose and he settles into it, change it and he moves there. `watch` makes his eyes follow the pointer.
 *
 * He is drawn flat at once, and swapped for the 3D model when he is nearly in view, the device can run it well and it has loaded. Both follow
 * the same actor, so the swap lands on the same frame of the same movement. If 3D drops frames he goes back to flat. What the student
 * chose in Settings comes before all of that, and changes him where he stands. `small` is for a tiny Aster beside another one: flat, unless they chose 3D.
 */
export function Classmate({ pose, version = "auto", className = "", watch = false, title, seed = 7 }: { pose: PoseName; version?: "auto" | "small" | "flat" | "solid"; className?: string; watch?: boolean; /** What to call him to a screen reader. Leave it out where the words beside him already do. */ title?: string; seed?: number }) {
  const box = useRef<HTMLDivElement>(null), flat = useRef<Puppet>(null), model = useRef<Puppet>(null), actor = useRef<Actor | null>(null), first = useRef(pose), showing = useRef(false);
  const [solid, setSolid] = useState(version === "solid"), [ready, setReady] = useState(false), free = version === "auto" || version === "small";

  useEffect(() => {
    if (!free) return;
    // After the page has settled, and only for someone about to see him: he is never why something else is slow.
    let id = 0, unwatch = () => {};
    const pick = () => setSolid(version === "small" ? asked() === "solid" && inSolid() : inSolid());
    const near = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      near.disconnect();
      id = window.setTimeout(pick, 350);
      unwatch = watchSolid(pick);
    }, { rootMargin: "700px 0px" });
    near.observe(box.current!);
    return () => {
      near.disconnect();
      window.clearTimeout(id);
      unwatch();
    };
  }, [version, free]);
  useEffect(() => {
    showing.current = solid && ready;
    if (solid || !ready) return;
    // The model fades out before it is put away.
    const id = window.setTimeout(() => setReady(false), 260);
    return () => window.clearTimeout(id);
  }, [solid, ready]);

  useEffect(() => {
    const a = (actor.current = new Actor(first.current, seed, reducedMotion())), el = box.current!, times: number[] = [];
    let raf = 0, last = 0, seen = true;
    const frame = (now: number) => {
      raf = seen && !document.hidden ? requestAnimationFrame(frame) : 0;
      const gone = last ? now - last : 0;
      // On a 120 or 144 Hz screen every other frame is plenty.
      if (gone && gone < 10) return;
      const r = a.step(gone / 1000);
      last = now;
      if (!showing.current) flat.current?.apply(r);
      model.current?.apply(r);
      // Judge the 3D by its first couple of seconds, once it has warmed up. Someone who asked for it gets it anyway.
      if (!free || !showing.current || times.length > 130 || !gone || asked()) return;
      times.push(gone);
      if (times.length === 130) {
        const middle = times.slice(30).sort((x, y) => x - y)[50];
        if (middle > 27) {
          tooSlow();
          setSolid(false);
        }
      }
    };
    const wake = () => {
      last = 0;
      if (!raf && seen && !document.hidden) raf = requestAnimationFrame(frame);
    };
    // Off screen he costs nothing.
    const view = new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake(); });
    view.observe(el);
    const look = (e: PointerEvent) => {
      const b = el.getBoundingClientRect();
      a.look((e.clientX - b.x - b.width / 2) / 420, (b.y + b.height * 0.48 - e.clientY) / 340);
    };
    const away = () => a.look(null);
    if (watch) {
      window.addEventListener("pointermove", look);
      document.documentElement.addEventListener("pointerleave", away);
    }
    const unwatch = watchMotion(() => { a.still = reducedMotion(); });
    document.addEventListener("visibilitychange", wake);
    flat.current?.apply(a.step(0));
    return () => {
      cancelAnimationFrame(raf);
      view.disconnect();
      unwatch();
      window.removeEventListener("pointermove", look);
      document.documentElement.removeEventListener("pointerleave", away);
      document.removeEventListener("visibilitychange", wake);
    };
  }, [seed, free, watch]);
  useEffect(() => { actor.current?.go(pose); }, [pose]);

  const shown = solid && ready;
  return (
    <div ref={box} className={className} role={title ? "img" : undefined} aria-label={title}>
      <div className="relative size-full">
        {version !== "solid" && <Flat ref={flat} className={`him ${shown ? "him-off" : ""}`} />}
        {(solid || ready) && <Model ref={model} className={`him ${shown ? "" : "him-off"}`} onReady={() => setReady(true)} onLost={() => { setReady(false); setSolid(false); }} />}
      </div>
    </div>
  );
}
