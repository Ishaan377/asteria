"use client";

import { useEffect } from "react";
import { RotateCcw } from "lucide-react";
import { TabLink } from "@/components/shell/tabs";

/** One screen failed. The menu around it still works. */
export default function AppError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <div className="px-4 pt-10 sm:px-6 lg:px-8" role="alert">
      <h1 className="text-[clamp(28px,3.4vw,42px)] font-bold">This screen didn&apos;t load</h1>
      <p className="mt-3 max-w-[34em] text-lg text-ink-2">Your work is saved. It&apos;s usually a slow connection, so trying again often fixes it.</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <button className="btn btn-primary" onClick={() => retry()}><RotateCcw size={17} aria-hidden /> Try again</button>
        <TabLink href="/app" className="btn btn-ghost">Go to Home</TabLink>
      </div>
    </div>
  );
}
