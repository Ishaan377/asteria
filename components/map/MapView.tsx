"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { ArrowLeft, Hand, List, Maximize2, Minimize2, Minus, Orbit, Plus, Scan, Rotate3D, Search, X } from "lucide-react";
import type { Graph, Mastery } from "@/lib/graph/types";
import { depths } from "@/lib/graph/dag";
import { afterFixing, estimateMinutes, recoveryPath, unlocks } from "@/lib/graph/unlock";
import { starSystem } from "@/lib/graph/system";
import { MASTERY_LABEL } from "@/lib/mastery";
import { appBase, type MapBase } from "@/lib/flow";
import { play } from "@/lib/sound";
import { Map3D, type Map3DHandle } from "./Map3D";
import { MapList } from "./MapList";
import { NodePanel } from "./NodePanel";
import { Legend } from "./Legend";
import { SoundToggle } from "@/components/ui/SoundToggle";
import { StudyProvider } from "@/components/travel/StudyProvider";
import { fetchDiagnostic } from "@/components/learn/questions";
import { Segmented } from "@/components/ui/Segmented";
import { hasWebGL, reducedMotion, useSize, watchMotion } from "./effects";

/** With reduced motion or no WebGL the full map opens as a list; a still map is one tap away where it can be drawn. */
const prefersList = () => reducedMotion() || !hasWebGL();

/** How wide the concept panel is, and how wide the map must be for it to sit beside a star. */
const PANEL = 340, BESIDE = 820;

export function MapView({
  mapId,
  graph,
  mastery,
  isNew = false,
  root,
  target,
  node,
  base = appBase(mapId),
}: {
  mapId: string;
  graph: Graph;
  mastery: Record<string, Mastery>;
  /** Just made: say what to do with it. */
  isNew?: boolean;
  root?: string | null;
  target?: string | null;
  /** Open on this concept's own system (a star tapped on a preview, or a link to it). */
  node?: string | null;
  /** Where this map's screens live, when it isn't one of the student's own. */
  base?: MapBase;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const expand = useRef<HTMLButtonElement>(null);
  const [sky, size] = useSize();
  // Beside the star where there is room, otherwise over the lower part of the map, so both are always in view.
  const beside = size.width >= BESIDE, low = Math.round(size.height * 0.46);
  const [full, setFull] = useState(false);
  const [miss, setMiss] = useState(false);
  const handle = useRef<Map3DHandle>(null);
  const autoList = useSyncExternalStore(watchMotion, prefersList, () => false);
  const [view, setView] = useState<"sky" | "list" | null>(null);
  const [dragMode, setDragMode] = useState<"pan" | "rotate">("pan");
  const mode = view ?? (autoList ? "list" : "sky");
  const has = (id?: string | null) => Boolean(id && graph.nodes.some((n) => n.id === id));
  const [selected, setSelected] = useState<string | null>(has(node) ? node! : null);
  const [chosen, setChosen] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [after, setAfter] = useState(false);
  const [fresh, setFresh] = useState(isNew);

  const name = (id: string) => graph.nodes.find((n) => n.id === id)?.name ?? id;
  // The concept that rests on the most others: usually where a course gets hard.
  const furthest = useMemo(() => {
    const level = depths(graph);
    return [...graph.nodes].sort((a, b) => (level[b.id] ?? 0) - (level[a.id] ?? 0))[0]?.id ?? "";
  }, [graph]);
  const rootOk = has(root) ? root! : null;
  const fixed = Boolean(rootOk && mastery[rootOk] === "green");
  const opened = useMemo(() => (rootOk ? unlocks(graph, rootOk, mastery) : []), [graph, rootOk, mastery]);
  const path = useMemo(() => (rootOk && target ? recoveryPath(graph, rootOk, target) : []), [graph, rootOk, target]);
  const minutes = estimateMinutes(path.length ? path : rootOk ? [rootOk] : [], mastery);

  const shownMastery = useMemo(() => (after && rootOk ? afterFixing(mastery, rootOk) : mastery), [after, rootOk, mastery]);
  const highlight = after && rootOk ? [rootOk, ...opened] : path.length ? path : null;
  // The details panel shows the view the map shows, and says when that's the After preview rather than now.
  const panelNote =
    !after || !rootOk || !selected
      ? null
      : selected === rootOk
        ? `After view: as if ${name(rootOk)} were fixed. Right now it's marked ${MASTERY_LABEL[mastery[rootOk] ?? "untested"]}.`
        : opened.includes(selected)
          ? `After view: unlocked once ${name(rootOk)} is fixed.`
          : null;

  useEffect(() => {
    const sync = () => setFull(document.fullscreenElement === frame.current);
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);

  useEffect(() => {
    if (!full) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    // Where native fullscreen is unavailable, keep keyboard focus inside the expanded workspace.
    const outside: HTMLElement[] = [];
    for (let el: HTMLElement | null = frame.current; el && el !== document.body; el = el.parentElement) {
      for (const sibling of el.parentElement?.children ?? []) {
        if (sibling !== el && sibling instanceof HTMLElement && !sibling.inert) {
          sibling.setAttribute("inert", "");
          outside.push(sibling);
        }
      }
    }
    return () => {
      document.body.style.overflow = previous;
      outside.forEach((el) => { el.inert = false; });
    };
  }, [full]);

  async function toggleFullscreen() {
    if (full) {
      if (document.fullscreenElement === frame.current) await document.exitFullscreen();
      setFull(false);
      expand.current?.focus({ preventScroll: true });
      return;
    }
    if (document.fullscreenEnabled && frame.current?.requestFullscreen) {
      try {
        await frame.current.requestFullscreen();
        return;
      } catch { /* Embedded browsers can decline fullscreen. Fill the viewport instead. */ }
    }
    setFull(true);
  }

  /** The address remembers the open concept, so a refresh or the Back button returns to the same star. */
  const open = useCallback((id: string | null) => {
    setMiss(false);
    setSelected(id);
    const url = new URL(window.location.href);
    if (id) url.searchParams.set("node", id);
    else url.searchParams.delete("node");
    window.history.replaceState(null, "", url);
  }, []);
  /** From the map itself: focus stays on the star. */
  function enter(id: string) {
    if (id === selected) return;
    play("select");
    play("enter");
    setChosen(null);
    open(id);
  }
  /** From the search box, the list or the panel: focus moves to the concept's heading. */
  function choose(id: string) {
    if (mode === "sky" && id !== selected) play("enter");
    setChosen(id);
    open(id);
  }
  const leave = useCallback(() => open(null), [open]);

  // Escape steps back one level: out of a star's system first, then out of the expanded view.
  useEffect(() => {
    if (!selected && !full) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented || document.querySelector("dialog[open]")) return;
      if (selected) leave();
      else if (!document.fullscreenElement) setFull(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected, full, leave]);

  // On a map that was just built, the star they open is the one they'll be asked about: get its questions while they read.
  useEffect(() => {
    if (!fresh || !selected) return;
    const timer = setTimeout(() => void fetchDiagnostic(mapId, selected).catch(() => {}), 600);
    return () => clearTimeout(timer);
  }, [fresh, selected, mapId]);

  const system = useMemo(() => (selected ? starSystem(graph, selected) : null), [graph, selected]);
  const alone = system && !system.prerequisites.length && !system.dependents.length;

  /** Picking a suggestion, or finishing a name, goes straight there. */
  function find(text: string) {
    setQuery(text);
    setMiss(false);
    const hit = graph.nodes.find((n) => n.name.toLowerCase() === text.trim().toLowerCase());
    if (hit) land(hit.id);
  }
  function search(e: React.FormEvent) {
    e.preventDefault();
    const q = query.trim().toLowerCase();
    if (!q) return;
    const hit = graph.nodes.find((n) => n.name.toLowerCase().includes(q));
    if (hit) land(hit.id);
    else setMiss(true);
  }
  function land(id: string) {
    setQuery("");
    choose(id);
  }
  const panel = (className: string, style?: React.CSSProperties) => selected && (
    <StudyProvider mapId={mapId} graph={graph} mastery={mastery} current={selected} base={base}>
      <div data-over-sky style={style} className={`overflow-y-auto overscroll-contain rounded-[20px] bg-card shadow-[0_24px_60px_-20px_#070918] ${className}`}>
        <NodePanel key={selected} mapId={mapId} graph={graph} nodeId={selected} mastery={shownMastery} note={panelNote} base={base} takeFocus={chosen === selected} onSelect={choose} onClose={leave} />
      </div>
    </StudyProvider>
  );

  return (
    <div className="grid gap-4">
      {fresh && !selected && (
        <div className="relative flex flex-wrap items-center gap-x-5 gap-y-3 rounded-[22px] bg-card py-4 pl-6 pr-16 ring-1 ring-line" role="status">
          <p className="min-w-0 flex-1 basis-72"><strong className="font-display text-xl font-semibold">Which one isn&apos;t clicking?</strong><span className="mt-0.5 block text-ink-2">Pick it on the map. A few questions find out what&apos;s missing underneath.</span></p>
          <button className="btn btn-soft" onClick={() => choose(furthest)}>Not sure? Try {name(furthest)}</button>
          <button className="tool-icon absolute right-2.5 top-2.5 sm:top-1/2 sm:-translate-y-1/2" onClick={() => setFresh(false)} aria-label="Dismiss"><X size={18} aria-hidden /></button>
        </div>
      )}

      {rootOk && (
        <div className="rounded-2xl bg-sand text-ink p-4 sm:p-5 flex flex-wrap items-center gap-4">
          <div className="flex-1 min-w-60">
            <p className="font-display text-xl font-bold">
              {fixed ? <>You fixed <span className="text-indigo">{name(rootOk)}</span>. {opened.length ? `${opened.length} ${opened.length === 1 ? "concept is" : "concepts are"} within reach` : "Everything that builds on it is in place"}</> : <>Fixing <span className="text-indigo">{name(rootOk)}</span> unlocks {opened.length} {opened.length === 1 ? "concept" : "concepts"}</>}
            </p>
            <p className="text-muted text-sm mt-1">
              {opened.slice(0, 4).map(name).join(", ")}
              {opened.length > 4 ? ` and ${opened.length - 4} more` : ""}
              {minutes && !fixed ? `. About ${minutes} min to get back on track (rough estimate)` : ""}
            </p>
          </div>
          {!fixed && <Segmented
            label="Before or after fixing it"
            options={[
              { value: "now", label: "Now" },
              { value: "after", label: "After" },
            ]}
            value={after ? "after" : "now"}
            onChange={(v) => setAfter(v === "after")}
            className="rounded-xl bg-ink/5 p-1"
            itemClass="min-h-11 px-4 rounded-lg text-sm font-bold"
            activeClass="bg-indigo text-white"
            indicatorClass="bg-indigo"
          />}
        </div>
      )}

      <div ref={frame} className={full ? "map-full" : "grid min-w-0 gap-4"}>
        {mode === "sky" ? (
          <div ref={sky} data-sky-frame className="relative isolate min-h-0 overflow-hidden rounded-[26px] bg-night">
            <Map3D
              height={full ? "100%" : "clamp(420px, calc(100svh - 250px), 780px)"} handleRef={handle} dragMode={dragMode} nodes={graph.nodes} links={graph.links} mastery={shownMastery}
              systemId={selected} highlight={highlight} onSelect={enter} panel={!selected ? undefined : beside ? { right: PANEL + 24, bottom: 0 } : { right: 0, bottom: low }}
              label={`Concept map, ${graph.nodes.length} concepts. Use the arrow keys to move between them and Enter to open one.`}
            />
            <div data-over-sky className="absolute left-3 top-3">
              {selected
                ? <button className="sky-btn" onClick={leave}><ArrowLeft size={18} aria-hidden /> Whole map</button>
                : <form onSubmit={search} role="search" className="sky-search" data-open={query ? "" : undefined}>
                    <label htmlFor="map-search"><Search size={18} aria-hidden /><span className="sr-only">Find a concept</span></label>
                    <input id="map-search" list="map-concepts" placeholder="Find a concept" autoComplete="off" value={query} onChange={(e) => find(e.target.value)} />
                    <datalist id="map-concepts">{graph.nodes.map((n) => <option key={n.id} value={n.name} />)}</datalist>
                  </form>}
              {miss && <p role="status" className="mt-2 w-fit rounded-xl bg-[#161a3cf2] px-3 py-2 text-sm font-semibold text-[#eef1ff]">Nothing by that name. Try a shorter one.</p>}
            </div>
            {!selected && (
              <button data-over-sky className="sky-btn absolute right-3 top-3" onClick={() => setView("list")}><List size={18} aria-hidden /> List</button>
            )}
            <div data-over-sky className={`absolute bottom-3 flex gap-1.5 ${!selected ? "right-3" : beside ? "left-3" : "hidden"}`} role="group" aria-label="Map controls" data-map-tools>
              {!selected && (
                <>
                  <button className="sky-btn px-0 max-md:hidden" aria-pressed={dragMode === "rotate"} onClick={() => setDragMode(dragMode === "rotate" ? "pan" : "rotate")} aria-label={dragMode === "rotate" ? "Drag to move" : "Drag to turn"} title={dragMode === "rotate" ? "Drag to move" : "Drag to turn"}>{dragMode === "rotate" ? <Hand size={18} aria-hidden /> : <Rotate3D size={18} aria-hidden />}</button>
                  <button className="sky-btn px-0 max-md:hidden" onClick={() => handle.current?.zoom(1 / 1.45)} aria-label="Zoom out" title="Zoom out"><Minus size={18} aria-hidden /></button>
                  <button className="sky-btn px-0 max-md:hidden" onClick={() => handle.current?.zoom(1.45)} aria-label="Zoom in" title="Zoom in"><Plus size={18} aria-hidden /></button>
                  <button className="sky-btn px-0" onClick={() => handle.current?.fit()} aria-label="Show the whole map" title="Show the whole map"><Scan size={18} aria-hidden /></button>
                </>
              )}
              <SoundToggle className="sky-btn px-0" />
              <button ref={expand} className="sky-btn px-0" onClick={toggleFullscreen} aria-label={full ? "Exit fullscreen" : "Open fullscreen"} title={full ? "Exit fullscreen" : "Open fullscreen"}>
                <span className="icon-swap" aria-hidden><Minimize2 size={18} className="pop-icon" data-off={!full || undefined} /><Maximize2 size={18} className="pop-icon" data-off={full || undefined} /></span>
              </button>
            </div>
            {alone && (
              <p data-over-sky className="absolute left-3 top-[68px] w-fit max-w-[22em] rounded-xl bg-[#161a3cf2] px-4 py-2.5 text-sm font-semibold text-[#eef1ff]">
                {name(selected!)} isn&apos;t linked to anything else on this map yet.
              </p>
            )}
            {selected && panel(beside ? "slide-in absolute right-3 top-3 max-h-[calc(100%-1.5rem)]" : "slide-up absolute inset-x-2 bottom-2", beside ? { width: PANEL } : { maxHeight: low })}
          </div>
        ) : (
          <div className="min-h-0 overflow-y-auto rounded-[26px] bg-card p-5 ring-1 ring-line sm:p-6">
            <div className="mb-5 flex flex-wrap items-center gap-2">
              <form onSubmit={search} role="search" className="min-w-0 flex-1 basis-48">
                <label htmlFor="list-search" className="sr-only">Find a concept</label>
                <input id="list-search" list="list-concepts" className="field" placeholder="Find a concept" autoComplete="off" value={query} onChange={(e) => find(e.target.value)} />
                <datalist id="list-concepts">{graph.nodes.map((n) => <option key={n.id} value={n.name} />)}</datalist>
              </form>
              <button className="btn btn-soft" onClick={() => setView("sky")}><Orbit size={18} aria-hidden /> Map</button>
              {miss && <p role="status" className="w-full text-sm font-semibold text-ink-2">Nothing by that name. Try a shorter one, or look through the list.</p>}
            </div>
            <MapList graph={graph} mastery={shownMastery} selectedId={selected} highlight={highlight} onSelect={choose} />
          </div>
        )}
        {selected && mode === "list" && panel("ring-1 ring-line")}
        {!full && <Legend />}
        <p className="sr-only" role="status">
          {selected && system ? `${name(selected)}, ${MASTERY_LABEL[shownMastery[selected] ?? "untested"].toLowerCase()}. ${system.prerequisites.length} prerequisites, ${system.dependents.length} build on it.` : ""}
        </p>
      </div>
    </div>
  );
}
