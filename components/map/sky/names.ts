import { nextStar, placeNames, type Beam, type NameItem, type Side } from "../labels";

/**
 * Concept names, as HTML over the canvas: crisp at any zoom, and each one a real button, so the sky can be read and
 * used with a keyboard or a screen reader. A concept keeps one button whether it is drawn as a star or as a planet.
 */
export type Anchor = { id: string; x: number; y: number; r: number; state: "plain" | "dim" | "path" | "active" | "centre" | "planet"; must: boolean; /** Pulled this far from where its name was placed. The name rides along. */ dx?: number; dy?: number };
type El = { button: HTMLElement; text: HTMLElement; w: number; h: number; side: Side | null; state: string; shown: boolean | null };
export type NameEvents = { select(id: string): void; focus(id: string | null): void };

export class Names {
  private els = new Map<string, El>();
  private captions: Record<"prerequisite" | "dependent", HTMLElement>;
  private stop: string | null = null; // the one star Tab lands on
  private anchors: Anchor[] = [];

  constructor(private layer: HTMLElement, private live: boolean, private on: NameEvents) {
    const caption = (text: string) => {
      const el = document.createElement("span");
      el.className = "orbit-name";
      el.textContent = text;
      el.setAttribute("aria-hidden", "true");
      el.hidden = true;
      layer.append(el);
      return el;
    };
    this.captions = { prerequisite: caption("Prerequisites"), dependent: caption("Builds on this") };
    if (live) {
      layer.addEventListener("keydown", this.key);
      layer.addEventListener("click", this.click);
      layer.addEventListener("focusin", this.focus);
      layer.addEventListener("focusout", this.blur);
    }
  }

  set(concepts: { id: string; name: string; label: string }[]) {
    const keep = new Set(concepts.map((c) => c.id));
    for (const [id, e] of this.els) if (!keep.has(id)) {
      e.button.remove();
      this.els.delete(id);
    }
    for (const c of concepts) {
      let e = this.els.get(c.id);
      if (!e) {
        const button = document.createElement(this.live ? "button" : "div");
        const text = document.createElement("span");
        button.className = "star-name";
        text.className = "star-text";
        button.append(text);
        button.dataset.id = c.id;
        button.hidden = true;
        if (this.live) {
          (button as HTMLButtonElement).type = "button";
          button.tabIndex = -1;
        }
        e = { button, text, w: 0, h: 0, side: null, state: "", shown: null };
        this.els.set(c.id, e);
      }
      if (e.text.textContent !== c.name) {
        e.text.textContent = c.name;
        e.w = 0;
      }
      if (this.live) e.button.setAttribute("aria-label", c.label);
      this.layer.append(e.button);
    }
    if (!this.stop || !keep.has(this.stop)) this.moveStop(concepts[0]?.id ?? null);
  }

  /** The star Tab lands on: the one last used, or the one the page is about. */
  moveStop(id: string | null) {
    if (this.stop) this.els.get(this.stop)?.button.setAttribute("tabindex", "-1");
    this.stop = id;
    if (id && this.live) this.els.get(id)?.button.setAttribute("tabindex", "0");
  }
  focusOn(id: string) {
    this.moveStop(id);
    this.els.get(id)?.button.focus({ preventScroll: true });
  }
  get hasFocus() {
    return this.layer.contains(document.activeElement);
  }
  resized() {
    for (const e of this.els.values()) e.w = 0;
  }

  /** Lay the names out for this frame. Anchors come most important first. */
  place(anchors: Anchor[], frame: { width: number; height: number; top: number; bottom: number }, keepClear: [number, number, number, number][], captions: { kind: "prerequisite" | "dependent"; x: number; y: number }[], beams: Beam[]) {
    this.anchors = anchors;
    const used = new Set(anchors.map((a) => a.id));
    for (const a of anchors) {
      const e = this.els.get(a.id);
      if (e && e.state !== a.state) {
        e.state = a.state;
        e.button.dataset.state = a.state;
        e.w = 0;
      }
    }
    for (const [id, e] of this.els) if (e.button.hidden === used.has(id)) e.button.hidden = !used.has(id);
    // Read every size together, then write: no layout thrash.
    for (const a of anchors) {
      const e = this.els.get(a.id);
      if (e && !e.w) {
        e.w = e.text.offsetWidth;
        e.h = e.text.offsetHeight;
      }
    }
    const blocked = [...keepClear];
    for (const kind of ["prerequisite", "dependent"] as const) {
      const el = this.captions[kind], c = captions.find((x) => x.kind === kind);
      if (el.hidden !== !c) el.hidden = !c;
      if (!c) continue;
      const w = el.offsetWidth, h = el.offsetHeight;
      const left = Math.min(Math.max(c.x - w / 2, 6), frame.width - w - 6), top = Math.max(c.y - h - 4, frame.top + 4);
      el.style.transform = `translate(${left.toFixed(1)}px,${top.toFixed(1)}px)`;
      blocked.push([left, top, left + w, top + h]);
    }
    const items: NameItem[] = [];
    for (const a of anchors) {
      const e = this.els.get(a.id);
      if (e) items.push({ id: a.id, x: a.x, y: a.y, r: a.r, w: e.w, h: e.h, last: e.side, must: a.must });
    }
    const placed = placeNames(items, frame, blocked, beams);
    for (const [id, e] of this.els) {
      const a = used.has(id) ? anchors.find((x) => x.id === id)! : null;
      const spot = placed.get(id);
      if (a) e.button.style.transform = `translate(${(a.x + (a.dx ?? 0) - 22).toFixed(1)}px,${(a.y + (a.dy ?? 0) - 22).toFixed(1)}px)`;
      if (spot && a) {
        e.side = spot.side;
        e.text.style.transform = `translate(${(spot.left - a.x + 22).toFixed(1)}px,${(spot.top - a.y + 22).toFixed(1)}px)`;
      }
      const shown = Boolean(spot);
      if (e.shown !== shown) {
        e.shown = shown;
        e.text.toggleAttribute("data-off", !shown);
        if (!shown) e.side = null;
      }
    }
  }

  /** The concept under a point: its name, or the nearest star within reach of a fingertip. */
  at(x: number, y: number): string | null {
    let best: string | null = null, near = Infinity;
    for (const a of this.anchors) {
      const e = this.els.get(a.id), ax = a.x + (a.dx ?? 0), ay = a.y + (a.dy ?? 0);
      const d = Math.hypot(ax - x, ay - y) - a.r;
      if (d < 20 && d < near) [near, best] = [d, a.id];
      if (e?.shown && e.side) {
        const m = /translate\(([-\d.]+)px,\s*([-\d.]+)px\)/.exec(e.text.style.transform);
        if (!m) continue;
        const left = ax - 22 + Number(m[1]), top = ay - 22 + Number(m[2]);
        if (x > left - 4 && x < left + e.w + 4 && y > top - 3 && y < top + e.h + 3 && near > 0) [near, best] = [0, a.id];
      }
    }
    return best;
  }

  private idOf = (e: Event) => (e.target as HTMLElement).closest<HTMLElement>(".star-name")?.dataset.id ?? null;
  private click = (e: Event) => {
    // Only keyboards and assistive tech click these directly; pointers are picked up by the sky itself.
    const id = this.idOf(e);
    if (!id) return;
    e.stopPropagation();
    this.on.select(id);
  };
  private focus = (e: Event) => {
    const id = this.idOf(e);
    if (!id) return;
    this.moveStop(id);
    this.on.focus(id);
  };
  private blur = () => this.on.focus(null);
  private key = (e: KeyboardEvent) => {
    const id = this.idOf(e);
    if (!id || !["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home"].includes(e.key) || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    const here = this.anchors.find((a) => a.id === id);
    const to = e.key === "Home" ? this.anchors[0]?.id : here && nextStar(here, e.key as "ArrowUp", this.anchors.filter((a) => a.id !== id));
    if (to) this.focusOn(to);
  };

  dispose() {
    this.layer.removeEventListener("keydown", this.key);
    this.layer.removeEventListener("click", this.click);
    this.layer.removeEventListener("focusin", this.focus);
    this.layer.removeEventListener("focusout", this.blur);
    this.layer.replaceChildren();
  }
}
