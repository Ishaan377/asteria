"use client";

import { useEffect, useImperativeHandle, useRef, useState, useSyncExternalStore, type Ref } from "react";
import type { Mastery, MapLink, MapNode } from "@/lib/graph/types";
import { reducedMotion, watchMotion } from "./effects";
import { Sky } from "./sky/engine";

export type Map3DHandle = { flyTo(id: string): void; pulse(id: string): void; fit(): void; zoom(factor: number): void };

export type Map3DProps = {
  nodes: MapNode[];
  links: MapLink[];
  mastery: Record<string, Mastery>;
  /** The concept the page is about: marked on the map, without moving to it. */
  selectedId?: string | null;
  /** Open this concept's own system: its prerequisites and what builds on it, in orbit. Null shows the whole map. */
  systemId?: string | null;
  /** Concepts to emphasise (e.g. a recovery path); everything else is dimmed. */
  highlight?: string[] | null;
  onSelect?: (id: string) => void;
  handleRef?: Ref<Map3DHandle>;
  /** Set only on the full map: what a drag does. Previews let the page scroll and only take taps. */
  dragMode?: "pan" | "rotate";
  /** The diagnostic follows each real question, even if WebGL loads after the first question. */
  follow?: string | null;
  height?: number | string;
  /** Drift gently until someone touches it (landing page). */
  autoRotate?: boolean;
  /** Stars strain towards the mouse and their links pull them back, like springy reins (landing page). */
  springy?: boolean;
  /** Pixels at the bottom of the frame covered by something else (a card): the map frames itself above them. */
  insetBottom?: number;
  /** Extra pixels to keep clear at the top and both sides of a wide frame, for a map whose edges fade out. */
  margin?: number;
  /** Pixels a panel covers while a concept is open: that concept centres itself in what is left. */
  panel?: { right: number; bottom: number };
  /** Says what the map is, for screen readers. */
  label?: string;
};

/** The constellation. All drawing lives in one plain engine (`sky/engine.ts`); this only hands it props. */
export default function Map3DInner({ nodes, links, mastery, selectedId = null, systemId = null, highlight = null, onSelect, handleRef, dragMode, follow = null, autoRotate = false, springy = false, insetBottom = 0, margin = 0, panel, label }: Map3DProps) {
  const stage = useRef<HTMLDivElement>(null), layer = useRef<HTMLDivElement>(null);
  const sky = useRef<Sky | null>(null);
  const select = useRef(onSelect);
  const reduce = useSyncExternalStore(watchMotion, reducedMotion, () => true);
  const [lost, setLost] = useState(false);
  const live = Boolean(onSelect), full = Boolean(dragMode), right = panel?.right ?? 0, bottom = panel?.bottom ?? 0;
  // A lost graphics context hands over to the list, through the error boundary around this component.
  if (lost) throw new Error("The graphics context was lost");

  useEffect(() => {
    select.current = onSelect;
  });

  useEffect(() => {
    const s = new Sky(stage.current!, layer.current!, full ? "map" : "preview", {
      select: live ? (id) => select.current?.(id) : undefined,
      lost: () => setLost(true),
      painted: () => stage.current?.setAttribute("data-painted", ""),
    });
    sky.current = s;
    return () => {
      sky.current = null;
      s.dispose();
    };
  }, [live, full]);

  // Order matters: options before the graph, so a still map never plays its entrance.
  useEffect(() => sky.current?.setOptions({ still: reduce, sway: autoRotate, inset: insetBottom, margin, panel: { right, bottom }, drag: dragMode ?? "none", springy }), [reduce, autoRotate, springy, insetBottom, margin, right, bottom, dragMode, live, full]);
  useEffect(() => sky.current?.setGraph({ nodes, links }, mastery), [nodes, links, mastery, live, full]);
  const path = highlight?.join("\n") ?? "";
  useEffect(() => sky.current?.setHighlight(path ? path.split("\n") : null), [path, live, full]);
  useEffect(() => sky.current?.setActive(selectedId), [selectedId, live, full]);
  useEffect(() => sky.current?.follow(follow), [follow, live, full]);
  useEffect(() => {
    sky.current?.enter(systemId);
    sky.current?.measureOverlays();
  }, [systemId, nodes, live, full]);

  useImperativeHandle(handleRef, () => ({
    flyTo: (id) => sky.current?.follow(id),
    pulse: (id) => sky.current?.ripple(id),
    fit: () => sky.current?.fit(),
    zoom: (f) => sky.current?.zoomBy(f),
  }), []);

  return (
    <div ref={stage} className="sky" role="group" aria-label={label ?? `Concept map, ${nodes.length} concepts. ${live ? "Use the arrow keys to move between them." : ""}`}>
      <div ref={layer} className="sky-names" aria-hidden={live ? undefined : true} />
    </div>
  );
}
