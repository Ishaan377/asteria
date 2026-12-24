"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Palette } from "lucide-react";
import type { PoseName } from "@/components/classmate/actor";
import { Bubble } from "@/components/classmate/Bubble";
import { inSolid, watchSolid } from "@/components/classmate/capable";
import { Classmate } from "@/components/classmate/Classmate";
import { hasWebGL, reducedMotion, watchMotion } from "@/components/map/effects";
import { Meteors } from "@/components/shell/Meteors";
import { Segmented } from "@/components/ui/Segmented";
import { choose } from "@/lib/prefs";
import { Switch } from "./SwitchRow";
import { usePrefs } from "./usePrefs";

const never = () => () => {};

/**
 * Aster exactly as he will be drawn everywhere else, because it is the same Aster. His two versions share every movement, so he
 * changes over in the middle of whatever he is doing, and has no idea why it feels different.
 */
function Drawn() {
  const solid = useSyncExternalStore(watchSolid, inSolid, () => true), can = useSyncExternalStore(never, hasWebGL, () => true);
  const [pose, setPose] = useState<PoseName>("hello"), [changes, setChanges] = useState(0);
  useEffect(() => {
    const id = window.setTimeout(() => setPose("listen"), changes ? 3200 : 2600);
    return () => window.clearTimeout(id);
  }, [changes]);
  const pick = (aster: "flat" | "solid") => {
    if ((aster === "solid") === solid) return;
    choose({ aster });
    setPose("surprised");
    setChanges((n) => n + 1);
  };
  return (
    <div>
      <div className="look">
        <span className="absolute -bottom-20 left-[calc(30%-98px)] size-[196px] rounded-full bg-[#c3c9ff]" aria-hidden />
        <Classmate pose={pose} watch className="absolute left-[calc(30%-88px)] -top-1 h-[262px] w-[176px]" />
        {changes > 0 && pose === "surprised" && <Bubble key={changes} beside="any" text="Did something change?" className="!absolute left-[calc(30%+66px)] top-11 max-w-[calc(70%-76px)] !px-4 !py-3 font-display text-[.95rem] font-semibold leading-snug" />}
      </div>
      <div className="mt-3 flex min-h-[52px] items-center justify-between gap-4">
        <p className="font-semibold">Aster</p>
        {can && (
          <Segmented
            label="How Aster is drawn"
            options={[{ value: "flat", label: "2D" }, { value: "solid", label: "3D" }]}
            value={solid ? "solid" : "flat"}
            onChange={pick}
            className="pick"
            itemClass="pick-item"
            activeClass="pick-on"
            indicatorClass="pick-ind"
          />
        )}
      </div>
      <p className="mt-1 text-sm text-muted">{can ? "The classmate you teach. 2D is lighter on an older device." : "The classmate you teach. This browser can't draw him in 3D."}</p>
    </div>
  );
}

/** A small Asteria with the same meteors behind its page. */
function Sky() {
  const on = usePrefs().meteors !== "off", still = useSyncExternalStore(watchMotion, reducedMotion, () => false);
  return (
    <div>
      <div className="look" aria-hidden>
        <div className="tiny">
          <div className="tiny-side"><b /><i data-on="" /><i /><i /><i /></div>
          <div className="relative">
            <Meteors mini />
            <div className="tiny-page"><b /><i /><span /></div>
          </div>
        </div>
      </div>
      <label className={still ? "" : "cursor-pointer"}>
        <span className="mt-3 flex min-h-[52px] items-center justify-between gap-4">
          <span className="font-semibold">Meteors</span>
          <Switch on={on && !still} disabled={still} set={(yes) => choose({ meteors: yes ? undefined : "off" })} />
        </span>
        <span className="mt-1 block text-sm text-muted">{still ? "Off while motion is reduced." : "One crosses the page every minute or so, but never while you're learning or answering."}</span>
      </label>
    </div>
  );
}

export function LookPanel() {
  return (
    <section className="card p-6" aria-labelledby="look-h">
      <h2 id="look-h" className="flex items-center gap-2 text-xl font-bold"><Palette size={20} className="shrink-0" aria-hidden /> Appearance</h2>
      <div className="mt-5 grid gap-x-6 gap-y-8 sm:grid-cols-2"><Drawn /><Sky /></div>
    </section>
  );
}
