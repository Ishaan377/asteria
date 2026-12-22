/** Pointer input for a sky: tap a star, drag to move or turn the map, scroll or pinch to zoom. */
export type DragMode = "pan" | "rotate" | "none";
export type ControlTarget = {
  pick(x: number, y: number): string | null;
  hover(id: string | null): void;
  tap(id: string): void;
  dragMode(shift: boolean): DragMode;
  drag(mode: DragMode, dx: number, dy: number): void;
  /** Returns false when it can't zoom any further that way, so the page scrolls instead. */
  zoom(factor: number, x: number, y: number): boolean;
  release(vx: number, vy: number, mode: DragMode): void;
  /** Where the pointer is over the sky, or null once it has gone. A finger only counts while it is down. */
  point?(at: { x: number; y: number } | null): void;
};

export function attachControls(el: HTMLElement, t: ControlTarget): () => void {
  const down = new Map<number, { x: number; y: number }>();
  let moved = false, startId: string | null = null, from = { x: 0, y: 0 }, mode: DragMode = "none";
  let speed = { x: 0, y: 0 }, lastMove = 0, spread = 0;
  const local = (e: { clientX: number; clientY: number }) => {
    const r = el.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const gap = () => {
    const [a, b] = [...down.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };

  const onDown = (e: PointerEvent) => {
    if (e.button > 0) return;
    const p = local(e);
    down.set(e.pointerId, p);
    t.point?.(p);
    if (down.size === 1) {
      moved = false;
      from = p;
      speed = { x: 0, y: 0 };
      startId = t.pick(p.x, p.y);
      mode = t.dragMode(e.shiftKey);
    } else if (down.size === 2) {
      moved = true;
      spread = gap();
    }
  };
  const onMove = (e: PointerEvent) => {
    const p = local(e);
    const was = down.get(e.pointerId);
    if (was || e.pointerType !== "touch") t.point?.(p);
    if (!was) {
      if (e.pointerType !== "touch") t.hover(t.pick(p.x, p.y));
      return;
    }
    down.set(e.pointerId, p);
    if (down.size === 2) {
      const now = gap(), [a, b] = [...down.values()];
      if (spread > 0) t.zoom(now / spread, (a.x + b.x) / 2, (a.y + b.y) / 2);
      spread = now;
      return;
    }
    if (!moved && Math.hypot(p.x - from.x, p.y - from.y) < (e.pointerType === "touch" ? 9 : 5)) return;
    if (!moved) {
      moved = true;
      if (mode !== "none") {
        el.setPointerCapture?.(e.pointerId);
        t.hover(null);
      }
    }
    if (mode === "none") return;
    const dt = Math.max(1, e.timeStamp - lastMove);
    lastMove = e.timeStamp;
    speed = { x: ((p.x - was.x) / dt) * 16, y: ((p.y - was.y) / dt) * 16 };
    t.drag(mode, p.x - was.x, p.y - was.y);
  };
  const onUp = (e: PointerEvent) => {
    if (!down.delete(e.pointerId)) return;
    if (e.pointerType === "touch") t.point?.(null);
    if (down.size) return;
    if (!moved && e.type === "pointerup") {
      const p = local(e), id = t.pick(p.x, p.y);
      if (id && id === startId) t.tap(id);
    } else if (mode !== "none" && e.timeStamp - lastMove < 60) t.release(speed.x, speed.y, mode);
  };
  const onLeave = (e: PointerEvent) => {
    t.point?.(null);
    if (!down.has(e.pointerId)) t.hover(null);
  };
  const onWheel = (e: WheelEvent) => {
    const p = local(e);
    const px = e.deltaY * (e.deltaMode === 1 ? 16 : 1);
    if (t.zoom(Math.exp(-Math.max(-160, Math.min(160, px)) * (e.ctrlKey ? 0.01 : 0.0022)), p.x, p.y)) e.preventDefault();
  };

  el.addEventListener("pointerdown", onDown);
  el.addEventListener("pointermove", onMove);
  el.addEventListener("pointerup", onUp);
  el.addEventListener("pointercancel", onUp);
  el.addEventListener("pointerleave", onLeave);
  el.addEventListener("wheel", onWheel, { passive: false });
  return () => {
    el.removeEventListener("pointerdown", onDown);
    el.removeEventListener("pointermove", onMove);
    el.removeEventListener("pointerup", onUp);
    el.removeEventListener("pointercancel", onUp);
    el.removeEventListener("pointerleave", onLeave);
    el.removeEventListener("wheel", onWheel);
  };
}
