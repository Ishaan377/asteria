"use client";

import { RotateCcw } from "lucide-react";
import { useTab } from "@/components/shell/tabs";
import { saveSampleTest } from "@/lib/demo/scope";
import { useSample } from "./SampleProvider";

/** Clears the sample session. Hidden until there is something to clear. */
export function StartOver() {
  const { session, send } = useSample();
  const open = useTab();
  if (!Object.keys(session.mastery).length) return null;
  return (
    <button className="btn btn-ghost btn-sm" onClick={() => { send({ type: "reset" }); saveSampleTest(null); open("/try"); }}>
      <RotateCcw size={16} aria-hidden /> Start over
    </button>
  );
}
