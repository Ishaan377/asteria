import { useEffect, useRef } from "react";
import { glide, type Glide } from "./glide";

/**
 * How far an element has been scrolled through, 0 to 1, handed to `draw` at most once a frame and only while it is
 * near the screen. The value glides after the page instead of jumping with each click of the wheel, and nothing takes
 * over the scroll itself.
 */
export function useProgress<T extends HTMLElement>(draw: (p: number, el: T) => void) {
  const ref = useRef<T>(null), fn = useRef(draw);
  useEffect(() => {
    fn.current = draw;
  });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let raf = 0, near = false, last = 0, now: Glide | null = null;
    const target = () => {
      const r = el.getBoundingClientRect(), room = r.height - window.innerHeight;
      return Math.min(1, Math.max(0, room > 0 ? -r.top / room : 0));
    };
    const run = (time: number) => {
      raf = 0;
      const to = target();
      // The first look, and anything that happened out of sight, is simply where it is.
      now = now && near && last ? glide(now, to, time - last) : { at: to, speed: 0 };
      last = time;
      fn.current(now.at, el);
      if (near && (now.at !== to || now.speed)) raf = requestAnimationFrame(run);
      else last = 0;
    };
    const ask = () => {
      if (!near || raf) return;
      // Waking up: the next frame measures time from here.
      last = performance.now() - 8;
      raf = requestAnimationFrame(run);
    };
    const seen = new IntersectionObserver(([e]) => {
      near = e.isIntersecting;
      ask();
    }, { rootMargin: "30% 0px" });
    seen.observe(el);
    window.addEventListener("scroll", ask, { passive: true });
    window.addEventListener("resize", ask);
    run(0);
    return () => {
      seen.disconnect();
      window.removeEventListener("scroll", ask);
      window.removeEventListener("resize", ask);
      cancelAnimationFrame(raf);
    };
  }, []);
  return ref;
}
