import type { Graph, Mastery } from "@/lib/graph/types";
import { Sky } from "@/components/map/sky/engine";

/**
 * The one sky used for flights. It is made ahead of time, while the page is idle, so the shaders are ready before
 * the student clicks; it is reused for every flight and thrown away after a few quiet minutes.
 */
let host: HTMLDivElement | null = null;
let sky: Sky | null = null;
let expire = 0;
const KEEP_MS = 180_000;

function ready(graph: Graph, mastery: Record<string, Mastery>) {
  if (!sky || !host) {
    host = document.createElement("div");
    host.className = "sky";
    const names = document.createElement("div");
    names.className = "sky-names";
    names.setAttribute("aria-hidden", "true");
    host.append(names);
    sky = new Sky(host, names, "flight", { lost: dropFlightSky, painted: () => host?.setAttribute("data-painted", "") });
  }
  sky.setOptions({ still: false, sway: false, inset: 0, drag: "none" });
  sky.setGraph(graph, mastery);
  window.clearTimeout(expire);
  expire = window.setTimeout(dropFlightSky, KEEP_MS);
  return { sky, host };
}

export function prepareFlight(graph: Graph, mastery: Record<string, Mastery>) {
  const s = ready(graph, mastery);
  if (!s.host.isConnected) s.sky.rehearse(window.innerWidth, window.innerHeight);
}

/** Puts the sky into `into` and flies. Returns a function that ends the flight and hands the sky back. */
export function launch(into: HTMLElement, graph: Graph, mastery: Record<string, Mastery>, ids: string[], ms: number, landed: () => void): () => void {
  const s = ready(graph, mastery);
  into.append(s.host);
  s.sky.fly(ids, ms, landed);
  return () => {
    s.sky.endFlight();
    s.host.remove();
  };
}

export function dropFlightSky() {
  window.clearTimeout(expire);
  sky?.dispose();
  host?.remove();
  sky = host = null;
}
