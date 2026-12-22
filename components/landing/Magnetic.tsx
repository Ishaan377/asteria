"use client";

import Link from "next/link";
import { useRef } from "react";
import { motionOK } from "@/components/ui/motion-client";

/** The page's main button leans a little towards the mouse, and its label a little further. Nothing on touch or keyboard. */
export function Magnetic({ href, className = "", children }: { href: string; className?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLAnchorElement>(null);
  const lean = (x: number, y: number) => {
    ref.current?.style.setProperty("--mx", `${x.toFixed(1)}px`);
    ref.current?.style.setProperty("--my", `${y.toFixed(1)}px`);
  };
  return (
    <Link
      ref={ref} href={href} className={`btn btn-primary magnetic ${className}`}
      onPointerMove={(e) => {
        if (e.pointerType !== "mouse" || !motionOK()) return;
        const r = e.currentTarget.getBoundingClientRect(), max = 7, clamp = (v: number) => Math.max(-max, Math.min(max, v * 0.22));
        lean(clamp(e.clientX - r.left - r.width / 2), clamp(e.clientY - r.top - r.height / 2));
      }}
      onPointerLeave={() => lean(0, 0)}
    >
      <span>{children}</span>
    </Link>
  );
}
