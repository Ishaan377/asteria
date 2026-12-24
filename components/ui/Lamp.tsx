"use client";

import { useEffect, useRef } from "react";
import { reducedMotion } from "@/components/map/effects";
import { pullTo, settled } from "./spring";

/** Eager while there is a mouse to follow, unhurried on the way home. */
const FOLLOW = 7, HOME = 2.6;

/**
 * The light inside a dark box. The stylesheet hangs it in its place (`.lamp`); a mouse that comes into the box draws it
 * along, and when the mouse leaves it drifts back. With a finger, or with motion turned down, it stays where it hangs.
 */
export function Lamp() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current!, box = el.parentElement!;
    let raf = 0, last = 0, x = { at: 0, v: 0 }, y = { at: 0, v: 0 }, goal = { x: 0, y: 0 }, pull = HOME;
    const frame = (now: number) => {
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 1 / 60);
      last = now;
      x = pullTo(x, goal.x, pull, dt);
      y = pullTo(y, goal.y, pull, dt);
      const there = settled(x, goal.x) && settled(y, goal.y);
      if (there) [x, y] = [{ at: goal.x, v: 0 }, { at: goal.y, v: 0 }];
      el.style.transform = x.at || y.at ? `translate3d(${x.at.toFixed(1)}px, ${y.at.toFixed(1)}px, 0)` : "";
      raf = there ? 0 : requestAnimationFrame(frame);
    };
    const go = (to: { x: number; y: number }, eager: number) => {
      [goal, pull] = [to, eager];
      if (raf) return;
      last = 0;
      raf = requestAnimationFrame(frame);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType === "touch" || reducedMotion()) return;
      // From where it hangs to the mouse. `offset` sizes ignore the movement it is already making.
      const b = box.getBoundingClientRect();
      go({ x: e.clientX - b.x - el.offsetLeft - el.offsetWidth / 2, y: e.clientY - b.y - el.offsetTop - el.offsetHeight / 2 }, FOLLOW);
    };
    const leave = () => go({ x: 0, y: 0 }, HOME);
    box.addEventListener("pointermove", move);
    box.addEventListener("pointerleave", leave);
    return () => {
      cancelAnimationFrame(raf);
      box.removeEventListener("pointermove", move);
      box.removeEventListener("pointerleave", leave);
    };
  }, []);
  return <span ref={ref} className="lamp" aria-hidden />;
}
