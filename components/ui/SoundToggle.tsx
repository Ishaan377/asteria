"use client";

import { useSyncExternalStore } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { setSound, soundOn, watchSound } from "@/lib/sound";

/** Map sounds, off until turned on. One choice for the whole app, kept on this device. */
export function SoundToggle({ className = "" }: { className?: string }) {
  const on = useSyncExternalStore(watchSound, soundOn, () => false);
  return (
    <button type="button" className={className} aria-pressed={on} aria-label="Map sounds" title={on ? "Turn map sounds off" : "Turn map sounds on"} onClick={() => setSound(!on)}>
      <span className="icon-swap" aria-hidden><Volume2 size={18} className="pop-icon" data-off={!on || undefined} /><VolumeX size={18} className="pop-icon" data-off={on || undefined} /></span>
    </button>
  );
}
