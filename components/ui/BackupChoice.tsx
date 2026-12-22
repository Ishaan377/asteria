"use client";

import { createContext, useContext, useSyncExternalStore } from "react";
import { backupAllowed } from "@/lib/ai/progress";

function subscribe(update: () => void) {
  window.addEventListener("asteria-backup", update);
  return () => window.removeEventListener("asteria-backup", update);
}

const Offered = createContext(false);
/** Told by the server whether a backup provider is set up. Without one there is nothing to choose. */
export function BackupOffered({ on, children }: { on: boolean; children: React.ReactNode }) {
  return <Offered value={on}>{children}</Offered>;
}

export function BackupChoice() {
  const enabled = useSyncExternalStore(subscribe, backupAllowed, () => false);
  if (!useContext(Offered)) return null;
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
