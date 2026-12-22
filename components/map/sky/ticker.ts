type Tick = (now: number, dt: number) => void;

/**
 * One animation loop for every sky on the page. While a flight is on screen it holds the loop, so the maps
 * underneath stop drawing instead of competing with it.
 */
const ticks = new Set<Tick>();
let holder: Tick | null = null;
let raf = 0;
let last = 0;

function loop(now: number) {
  raf = requestAnimationFrame(loop);
  const dt = Math.min(64, now - last || 16);
  last = now;
  if (holder) holder(now, dt);
  else for (const t of [...ticks]) t(now, dt);
}

export function addTick(t: Tick, exclusive = false): () => void {
  ticks.add(t);
  if (exclusive) holder = t;
  if (!raf) {
    last = performance.now();
    raf = requestAnimationFrame(loop);
  }
  return () => {
    ticks.delete(t);
    if (holder === t) holder = null;
    if (!ticks.size && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  };
}
