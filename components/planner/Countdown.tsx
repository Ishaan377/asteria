"use client";

import { useSyncExternalStore } from "react";
import { daysUntil, formatDay } from "@/lib/planner";

// Countdown is computed in the browser so it uses the student's own time zone.
const noop = () => () => {};

export function Countdown({ iso, className }: { iso: string; className?: string }) {
  const days = useSyncExternalStore(noop, () => daysUntil(iso, new Date()), () => null);
  if (days === null) return <span className={className}>&nbsp;</span>;
  const text = days < 0 ? "Done" : days === 0 ? "Today" : days === 1 ? "Tomorrow" : `In ${days} days`;
  return <span className={className}>{text}</span>;
}

/** When a to-do is due, in words. A late one says so: colour alone is easy to miss. */
export function DueDay({ date, done = false }: { date: string; done?: boolean }) {
  const iso = `${date}T12:00`, days = useSyncExternalStore(noop, () => daysUntil(iso, new Date()), () => null);
  if (days === null || done || days > 1) return <>{formatDay(iso)}</>;
  return days < 0 ? <span className="font-semibold text-bad">Overdue since {formatDay(iso)}</span> : <span className="font-semibold text-ink">{days ? "Tomorrow" : "Today"}</span>;
}

/** The day of a timestamp, worked out in the browser so it is the student's own day, not the server's. */
export function LocalDay({ iso }: { iso: string }) {
  const text = useSyncExternalStore(noop, () => formatDay(iso), () => null);
  return <>{text ?? "\u00a0"}</>;
}
