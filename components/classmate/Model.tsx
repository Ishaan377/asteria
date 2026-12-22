"use client";

import { useEffect, useImperativeHandle, useRef, type Ref } from "react";
import type { Rig } from "./actor";
import type { Puppet } from "./Flat";
import type { Solid } from "./solid";

/** The 3D version of him on a clear canvas. Loads its code only when it is first needed. */
export function Model({ ref, className, onReady, onLost }: { ref?: Ref<Puppet>; className?: string; onReady?: () => void; onLost?: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null), solid = useRef<Solid | null>(null), last = useRef<Rig | null>(null), tell = useRef({ onReady, onLost });
  useEffect(() => { tell.current = { onReady, onLost }; });
  useImperativeHandle(ref, () => ({
    apply(r) {
      last.current = r;
      solid.current?.apply(r);
    },
  }), []);
  useEffect(() => {
    let gone = false, stop = () => {};
    const el = canvas.current!;
    void import("./solid").then(({ Solid }) => {
      if (gone) return;
      const s = (solid.current = new Solid(el, () => tell.current.onLost?.())), box = el.parentElement!;
      const fit = () => {
        s.size(box.clientWidth, box.clientHeight);
        if (last.current) s.apply(last.current);
      };
      fit();
      const watch = new ResizeObserver(fit);
      watch.observe(box);
      stop = () => {
        watch.disconnect();
        s.dispose();
      };
      tell.current.onReady?.();
    }).catch(() => !gone && tell.current.onLost?.());
    return () => {
      gone = true;
      solid.current = null;
      stop();
    };
  }, []);
  return <canvas ref={canvas} className={className} aria-hidden />;
}
