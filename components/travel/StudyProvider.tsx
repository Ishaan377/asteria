"use client";

import { createContext, useContext, useMemo } from "react";
import { appBase, type MapBase } from "@/lib/flow";
import type { Graph, Mastery } from "@/lib/graph/types";

/** The map a learning screen belongs to, and where on it the student is. Lets any "next step" button travel there. */
export type Study = {
  mapId: string;
  graph: Graph;
  mastery: Record<string, Mastery>;
  /** The concept this screen is about. */
  current: string | null;
  base: MapBase;
  /** The subject it belongs to, for its medal. */
  subject?: { name: string; icon: string } | null;
};

const Ctx = createContext<Study | null>(null);
export const useStudy = () => useContext(Ctx);

export function StudyProvider({ mapId, graph, mastery, current = null, base, subject = null, children }: Omit<Study, "base" | "current"> & { base?: MapBase; current?: string | null; children: React.ReactNode }) {
  const value = useMemo(() => ({ mapId, graph, mastery, current, base: base ?? appBase(mapId), subject }), [mapId, graph, mastery, current, base, subject]);
  return <Ctx value={value}>{children}</Ctx>;
}

/** The same map with fresher results: after a diagnosis, the flight shows what the answers just found. */
export function StudyUpdate({ mastery = {}, current, children }: { mastery?: Record<string, Mastery>; current?: string | null; children: React.ReactNode }) {
  const study = useStudy();
  const news = JSON.stringify(mastery); // compared by content: callers pass a fresh object every render
  const value = useMemo(() => (study ? { ...study, mastery: { ...study.mastery, ...(JSON.parse(news) as Record<string, Mastery>) }, current: current === undefined ? study.current : current } : null), [study, news, current]);
  return <Ctx value={value}>{children}</Ctx>;
}
