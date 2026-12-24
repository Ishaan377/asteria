"use client";

import { useSyncExternalStore } from "react";
import { Accessibility } from "lucide-react";
import { Segmented } from "@/components/ui/Segmented";
import { choose } from "@/lib/prefs";
import { setSound, soundOn, watchSound } from "@/lib/sound";
import { SwitchRow } from "./SwitchRow";
import { usePrefs } from "./usePrefs";

/** The letters look further apart than the sizes are, so the three are easy to tell from each other. */
const SIZES = [{ v: "1", name: "Standard", em: 1 }, { v: "1.12", name: "Large", em: 1.25 }, { v: "1.25", name: "Larger", em: 1.55 }];

export function AccessibilityPanel() {
  const p = usePrefs(), sound = useSyncExternalStore(watchSound, soundOn, () => false);
  return (
    <section className="card px-6 pb-2 pt-6" aria-labelledby="a11y-h">
      <h2 id="a11y-h" className="flex items-center gap-2 text-xl font-bold"><Accessibility size={20} className="shrink-0" aria-hidden /> Reading and motion</h2>
      <div className="mt-2 divide-y divide-line">
        <div className="flex items-center justify-between gap-4 py-4">
          <p className="font-semibold">Text size</p>
          <Segmented
            label="Text size"
            options={SIZES.map(({ v, name, em }) => ({ value: v, label: <><span aria-hidden style={{ fontSize: `${em}em` }}>Aa</span><span className="sr-only">{name}</span></> }))}
            value={p.scale ?? "1"}
            onChange={(scale) => choose({ scale })}
            className="pick"
            itemClass="pick-item"
            activeClass="pick-on"
            indicatorClass="pick-ind"
          />
        </div>
        <SwitchRow name="Easier-to-read font" on={p.font === "dyslexia"} set={(on) => choose({ font: on ? "dyslexia" : undefined })}>
          Atkinson Hyperlegible, with wider letter and word spacing. Helps many readers with dyslexia.
        </SwitchRow>
        <SwitchRow name="Reduce motion" on={p.motion === "reduce"} set={(on) => choose({ motion: on ? "reduce" : undefined })}>
          Stops animations, opens the full map as a list, and goes straight to the next screen instead of flying there. Your device setting is respected automatically too.
        </SwitchRow>
        <SwitchRow name="Map sounds" on={sound} set={setSound}>
          Quiet cues when you open a star and travel between concepts. Off unless you turn it on.
        </SwitchRow>
      </div>
    </section>
  );
}
