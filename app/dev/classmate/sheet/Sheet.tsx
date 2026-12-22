"use client";

import { useEffect, useRef } from "react";
import { Actor, POSES, still, type PoseName, type Rig } from "@/components/classmate/actor";
import { Classmate } from "@/components/classmate/Classmate";
import { Flat, type Puppet } from "@/components/classmate/Flat";
import { Model } from "@/components/classmate/Model";

function One({ pose, at, night, solid }: { pose: PoseName; at: number; night: boolean; solid: boolean }) {
  const ref = useRef<Puppet>(null);
  useEffect(() => ref.current?.apply(still(pose, at)), [pose, at]);
  return <figure className={`rounded-2xl ${night ? "bg-night text-white" : "bg-card"}`}>{solid ? <div className="relative h-[430px]"><Model ref={ref} className="absolute inset-0 size-full" /></div> : <Flat ref={ref} className="h-[430px] w-full" />}<figcaption className="pb-2 text-center text-sm font-semibold">{pose}</figcaption></figure>;
}

/** Every pose, frozen the same number of seconds in. */
export function Sheet({ at, only, night, live, solid }: { at: number; only?: string; night: boolean; live: boolean; solid: boolean }) {
  const list = (Object.keys(POSES) as PoseName[]).filter((p) => !only || only.split(",").includes(p));
  return <div className="grid gap-3 p-3" style={{ gridTemplateColumns: `repeat(${Math.min(4, list.length)}, 1fr)` }}>{list.map((p, i) => (live ? <figure key={p} className={`rounded-2xl ${night ? "bg-night text-white" : "bg-card"}`}><Classmate pose={p} version={solid ? "solid" : "flat"} seed={i + 3} className="h-[330px]" watch /><figcaption className="pb-2 text-center text-sm font-semibold">{p}</figcaption></figure> : <One key={p} pose={p} at={at} night={night} solid={solid} />))}</div>;
}

/** The way from one pose to another, a frame at a time, so the in-betweens can be judged. */
export function Film({ from, to, every = 0.07, solid }: { from: PoseName; to: PoseName; every?: number; solid: boolean }) {
  const boxes = useRef<(Puppet | null)[]>([]), n = 14;
  useEffect(() => {
    const a = new Actor(from, 7), rigs: Rig[] = [];
    for (let t = 0; t < 1.5; t += 1 / 60) a.step(1 / 60);
    a.go(to);
    for (let i = 0; i < n; i++) for (let t = 0; t < every - 1e-6; t += 1 / 100) rigs[i] = a.step(1 / 100);
    rigs.forEach((r, i) => boxes.current[i]?.apply(r));
  }, [from, to, every]);
  return <div className="grid grid-cols-7 gap-1 p-2">{Array.from({ length: n }, (_, i) => <div key={i} className="relative h-[300px] rounded-xl bg-card">{solid ? <Model ref={(x) => { boxes.current[i] = x; }} className="absolute inset-0 size-full" /> : <Flat ref={(x) => { boxes.current[i] = x; }} className="size-full" />}<span className="absolute left-2 top-1 text-xs">{Math.round((i + 1) * every * 1000)}</span></div>)}</div>;
}
