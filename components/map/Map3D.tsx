"use client";

import dynamic from "next/dynamic";
import { Component, useSyncExternalStore, type ReactNode } from "react";
import type { Map3DProps } from "./Map3DInner";
import { hasWebGL } from "./effects";
import { MapList } from "./MapList";

export type { Map3DHandle, Map3DProps } from "./Map3DInner";

const Inner = dynamic<Map3DProps>(() => import("./Map3DInner"), {
  ssr: false,
  loading: () => (
    <div className="grid h-full min-h-[240px] place-items-center bg-night text-[#c3cbef]" role="status">
      <div className="w-44 grid justify-items-center gap-3">
        <svg viewBox="0 0 150 90" className="map-skeleton w-32" fill="none" stroke="#5d689f" strokeWidth="1.5" aria-hidden>
          <path d="M16 76 50 46 75 12 100 46 134 76 M50 46 75 76 100 46" />
          {[[16,76],[75,76],[134,76],[50,46],[100,46],[75,12]].map(([x,y]) => <circle key={x+"-"+y} cx={x} cy={y} r="4" fill="#a9bfe8" stroke="none" />)}
        </svg>
        <p className="text-sm font-bold">Loading the map…</p>
      </div>
    </div>
  ),
});

const noop = () => () => {};

/** The same concepts as the constellation, as a readable list by level. Used whenever 3D can't run. */
function Fallback({ nodes, links, mastery, selectedId, systemId, highlight, onSelect, height = 560 }: Map3DProps) {
  return (
    <div data-map-list className="card p-5 overflow-y-auto text-ink" style={{ maxHeight: height }} role="region" aria-label="Concept map (list view)">
      <MapList graph={{ nodes, links }} mastery={mastery} selectedId={systemId ?? selectedId} highlight={highlight} onSelect={onSelect} />
    </div>
  );
}

/** If WebGL fails after it starts (lost context, driver error), show the list instead of breaking the page. */
class Guard extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(e: unknown) {
    console.warn("3D map failed; showing the list instead", e);
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/** The 3D map, loaded only in the browser and only where WebGL works. */
export function Map3D(props: Map3DProps) {
  const ok = useSyncExternalStore(noop, hasWebGL, () => null);
  if (ok === null) return <div className="bg-night" style={{ height: props.height ?? 560 }} />;
  if (!ok) return <Fallback {...props} />;
  return (
    <Guard fallback={<Fallback {...props} />}>
      <div style={{ height: props.height ?? 560 }}><Inner {...props} /></div>
    </Guard>
  );
}
