"use client";

import { createContext, useContext, useMemo, useSyncExternalStore } from "react";
import { backupAllowed } from "@/lib/ai/progress";

function subscribe(update: () => void) {
  window.addEventListener("asteria-backup", update);
  return () => window.removeEventListener("asteria-backup", update);
}

type Helpers = { /** Steps in by itself when Google is busy, and asks Aster's questions. */ adaption: boolean; /** Only used by someone who ticks the box below. */ backup: boolean };
const Who = createContext<Helpers>({ adaption: false, backup: false });
/** Told by the server which other AI services are set up, so every notice on the page tells the truth. */
export function AIHelpers({ adaption, backup, children }: Helpers & { children: React.ReactNode }) {
  const on = useMemo(() => ({ adaption, backup }), [adaption, backup]);
  return <Who value={on}>{children}</Who>;
}
export const useAIHelpers = () => useContext(Who);

export function BackupChoice() {
  const enabled = useSyncExternalStore(subscribe, backupAllowed, () => false);
  if (!useAIHelpers().backup) return null;
  return (
    <label className="flex items-start gap-2 text-xs leading-relaxed text-muted">
      <input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-indigo" checked={enabled} onChange={e => {
        try {
          sessionStorage.setItem("asteria.openrouter", e.target.checked ? "yes" : "no");
          window.dispatchEvent(new Event("asteria-backup"));
        } catch { e.target.checked = false; }
      }} />
      <span>Allow the free NVIDIA backup via OpenRouter in this tab if Gemini fails. Notes, answers and photos may be logged for model improvement. Only use non-confidential material without personal details.</span>
    </label>
  );
}
