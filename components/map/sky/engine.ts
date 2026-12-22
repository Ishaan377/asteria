import {
  BufferAttribute, BufferGeometry, Color, CustomBlending, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, LineSegments, Matrix4,
  Mesh, NoColorSpace, OneFactor, OneMinusSrcAlphaFactor, OrthographicCamera, PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget,
} from "three";
import type { Graph, Mastery } from "@/lib/graph/types";
import { MASTERY_LABEL } from "@/lib/mastery";
import { depths } from "@/lib/graph/dag";
import { constellation, seeded, shapeFor, type Constellation, type Point } from "@/lib/graph/constellation";
import { starSystem, type StarSystem } from "@/lib/graph/system";
import { attachControls, type DragMode } from "./controls";
import type { Beam } from "../labels";
import { Names, type Anchor } from "./names";
import { FEEL, Reins, type Vec } from "./reins";
import { rgb, SKY, STAR, STATE } from "./palette";
import { addTick } from "./ticker";
import { at, clampView, easeInOut, easeOut, fitView, flightPath, focal, FOV, mix, move, orbitTilt, see, settle, smooth, stretch, systemView, type Move, type Pose, type View } from "./view";
import {
  backdropFrag, chartFrag, chartVert, dustFrag, dustVert, linkFrag, linkVert, nebulaFrag, nebulaVert, orbitFrag, orbitVert, planetFrag, planetVert, starFrag, starVert,
} from "./shaders";

export type SkyMode = "map" | "preview" | "flight";
export type SkyEvents = { select?(id: string): void; lost?(): void; painted?(): void };

type RGB = [number, number, number];
type Star = {
  id: string; name: string; home: Point; pos: Point; from: Point; r: number; seed: number; dotted: boolean; delay: number; degree: number;
  mastery: Mastery; color: RGB; alpha: number; active: number; ripple: number; goal: { alpha: number; active: number };
};
type Link = { a: Star; b: Star; lit: number; alpha: number; goal: { lit: number; alpha: number } };
type Planet = { star: Star; kind: "prerequisite" | "dependent"; ring: number; radius: number; angle: number; active: number };
/** Where a concept is drawn: pixels, its radius in pixels, and how much it looks like a planet rather than a star. */
type Spot = { x: number; y: number; r: number; planet: number; alpha: number };
/** A system opening, closing or handing over: who is moving, and where each of them was drawn when it began. */
type Cast = { centre: Star; planets: Planet[]; leaving: Star[]; was: Map<string, Spot>; opening: boolean };
const PLANET = 1.75;

const DUST = 1100, MAX_PLANETS = 64;
const GLSL = { transparent: true, depthTest: false, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, premultipliedAlpha: true } as const;

function quads(count: number, sizes: Record<string, number>) {
  const g = new InstancedBufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  for (const [name, size] of Object.entries(sizes)) g.setAttribute(name, new InstancedBufferAttribute(new Float32Array(Math.max(1, count) * size), size).setUsage(DynamicDrawUsage));
  g.instanceCount = count;
  return g;
}

/**
 * The one renderer behind every sky in the app: small previews, the full map, a star's own system and the flight
 * between concepts. All of them place stars from the same `constellation()`, so a star is always where it was.
 */
export class Sky {
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(FOV, 1, 1, 6000);
  private names: Names;
  private off: (() => void)[] = [];
  private shared = { uRes: { value: new Vector2(1, 1) }, uDpr: { value: 1 }, uTime: { value: 0 } };
  private nebula: WebGLRenderTarget | null = null;
  private backdrop!: Mesh; private dust!: Mesh; private chart!: LineSegments;
  private starMesh: Mesh | null = null; private linkMesh: Mesh | null = null; private planetMesh: Mesh;
  private orbitMeshes: Mesh[] = [];

  private w = 0; private h = 0; private dpr = 1; private slow = 0;
  private graph: Graph = { nodes: [], links: [] };
  private mastery: Record<string, Mastery> = {};
  private layout: Constellation = { shape: "wide", points: {}, width: 0, height: 0 };
  private stars: Star[] = []; private byId = new Map<string, Star>(); private links: Link[] = [];
  private morph = 1;

  private view: View = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, dist: 700 };
  private home: View = this.view;
  private tween: { from: View; to: View; way: Move; t: number; ms: number } | null = null;
  private cast: Cast | null = null; private eased = 1;
  private touched = false; private glide = { x: 0, y: 0, mode: "none" as DragMode };

  private highlight: string[] | null = null; private active: string | null = null; private hovered: string | null = null; private focused: string | null = null;
  private flow = 1; private sway = false; private inset = 0; private margin = 0; private panel = { right: 0, bottom: 0 }; private drag: DragMode = "none"; private followed: string | null = null;
  private keepClear: [number, number, number, number][] = [];
  private back: string | null = null;
  /** Stars that strain towards the pointer, on links that act like ropes. Only where the page asks for it. */
  private springy = false; private reins: Reins | null = null; private pointer: Vec | null = null;
  private landing: (() => void) | null = null;

  private system: StarSystem | null = null; private planets: Planet[] = []; private open = 0; private outside: { view: View; atHome: boolean } | null = null; private spin = 0;
  private trip: { pose: (u: number, near: number) => Pose; ids: string[]; t: number; ms: number; near: number; after: number; landed: () => void } | null = null;

  private still = false; private visible = true; private dirty = true; private born = -1; private drawn = 0; private dead = false; private painted = false;

  constructor(private host: HTMLElement, layer: HTMLElement, private mode: SkyMode, private on: SkyEvents) {
    this.renderer = new WebGLRenderer({ antialias: false, alpha: false, powerPreference: mode === "preview" ? "default" : "high-performance", stencil: false, depth: false });
    this.renderer.setClearColor(new Color(SKY.deep), 1);
    const canvas = this.renderer.domElement;
    canvas.setAttribute("aria-hidden", "true");
    canvas.className = "sky-canvas";
    host.prepend(canvas);
    this.names = new Names(layer, Boolean(on.select), {
      select: (id) => on.select?.(id),
      focus: (id) => {
        this.focused = id;
        if (id && !this.system) this.reveal(id);
        this.aim();
      },
    });

    this.scenery();
    this.planetMesh = new Mesh(quads(MAX_PLANETS, { iPos: 3, iColor: 3, iA: 4 }), this.glsl(planetVert, planetFrag, { uSun: { value: new Vector3() }, uSunR: { value: 6 } }));
    this.add(this.planetMesh, 7);
    (this.planetMesh.geometry as InstancedBufferGeometry).instanceCount = 0;

    const lost = (e: Event) => {
      e.preventDefault();
      if (!this.dead) on.lost?.();
    };
    canvas.addEventListener("webglcontextlost", lost);
    const ro = new ResizeObserver(([e]) => this.resize(Math.floor(e.contentRect.width), Math.floor(e.contentRect.height)));
    ro.observe(host);
    const io = new IntersectionObserver(([e]) => ((this.visible = e.isIntersecting), (this.dirty = true)));
    io.observe(host);
    this.off.push(() => canvas.removeEventListener("webglcontextlost", lost), () => ro.disconnect(), () => io.disconnect());
    if (on.select) this.off.push(attachControls(host, this.controls()));
    if (mode !== "flight") this.off.push(addTick(this.tick));
  }

  /* ---------- What to show ---------- */

  setGraph(graph: Graph, mastery: Record<string, Mastery>) {
    const same = graph.nodes === this.graph.nodes && graph.links === this.graph.links;
    this.graph = graph;
    this.mastery = mastery;
    if (!same || !this.stars.length) this.build();
    else for (const s of this.stars) {
      const m = mastery[s.id] ?? "untested";
      if (m === s.mastery) continue;
      s.mastery = m;
      if (!this.still) s.ripple = 0;
    }
    this.label();
    this.aim();
  }
  setHighlight(ids: string[] | null, flow = 1) {
    this.highlight = ids?.length ? ids : null;
    this.flow = flow;
    this.aim();
  }
  setActive(id: string | null) {
    this.active = id;
    if (id && !this.names.hasFocus) this.names.moveStop(id);
    this.aim();
  }
  setOptions(o: { still: boolean; sway: boolean; inset: number; margin?: number; panel?: { right: number; bottom: number }; drag: DragMode; springy?: boolean }) {
    this.still = o.still;
    if (this.springy !== (Boolean(o.springy) && !o.still)) {
      this.springy = !this.springy;
      this.tie();
    }
    this.sway = o.sway;
    this.drag = o.drag;
    const panel = o.panel ?? { right: 0, bottom: 0 }, moved = panel.right !== this.panel.right || panel.bottom !== this.panel.bottom;
    this.panel = panel;
    const open = this.system && this.byId.get(this.system.id);
    if (moved && open && this.w) this.go(this.systemAt(open), 420);
    if (o.inset !== this.inset || (o.margin ?? 0) !== this.margin) {
      this.inset = o.inset;
      this.margin = o.margin ?? 0;
      if (this.w) this.frameUp(false);
    }
    this.gestures();
    this.dirty = true;
  }
  /** Keep names out from under anything laid over the sky (buttons, captions). */
  measureOverlays() {
    const at = this.host.getBoundingClientRect();
    this.keepClear = [...(this.host.closest("[data-sky-frame]") ?? this.host).querySelectorAll<HTMLElement>("[data-over-sky]")].map((el) => {
      const r = el.getBoundingClientRect();
      return [r.left - at.left - 4, r.top - at.top - 4, r.right - at.left + 4, r.bottom - at.top + 4];
    });
    this.dirty = true;
  }

  /* ---------- Where to look ---------- */

  fit() {
    if (this.system) return;
    this.touched = false;
    this.go(this.home, 620);
  }
  zoomBy(factor: number) {
    if (this.system || this.trip) return;
    const v = this.tween?.to ?? this.view;
    this.touched = true;
    this.go(clampView({ ...v, dist: v.dist / factor }, { w: this.layout.width, h: this.layout.height }, this.home), 260);
    this.gestures();
  }
  /** Lean towards a concept without leaving the wide view. */
  follow(id: string | null) {
    this.followed = id;
    const s = id ? this.byId.get(id) : null;
    if (!s || this.system || this.trip) return;
    const k = 0.62;
    this.go({ ...this.home, x: this.home.x + (s.home.x - this.home.x) * k, y: this.home.y + (s.home.y - this.home.y) * k, dist: this.home.dist * 0.78 }, 760);
  }
  ripple(id: string) {
    const s = this.byId.get(id);
    if (s && !this.still) s.ripple = 0;
    this.dirty = true;
  }

  /** Enter a star's own system, move to another one, or (null) go back out to where the student was. */
  enter(id: string | null) {
    if (id === (this.system?.id ?? null)) return;
    const was = this.spots(), left = this.system && this.byId.get(this.system.id), orbiting = this.planets;
    if (!id) {
      this.system = null;
      if (left) this.cast = { centre: left, planets: orbiting, leaving: [], was, opening: false };
      // The frame may have changed shape while the star was open. The map takes its new arrangement on the way out.
      if (this.w && shapeFor(this.w, this.h - this.inset) !== this.layout.shape) this.frameUp(false);
      this.go(this.outside && !this.outside.atHome ? this.outside.view : this.home);
      this.outside = null;
      // Back to the star they came from, unless they have moved on to something else on the page.
      this.names.moveStop(left!.id);
      this.back = left!.id;
    } else {
      const s = this.byId.get(id);
      if (!s) return;
      if (!this.system) this.outside = { view: this.tween?.to ?? this.view, atHome: !this.touched };
      this.system = starSystem(this.graph, id);
      this.spin = 0;
      this.buildSystem(s);
      const staying = new Set([id, ...this.planets.map((p) => p.star.id)]);
      this.cast = { centre: s, planets: this.planets, leaving: left ? [left, ...orbiting.map((p) => p.star)].filter((x) => !staying.has(x.id)) : [], was, opening: true };
      this.ripple(id);
      if (this.w) this.go(this.systemAt(s));
      this.names.moveStop(id);
    }
    this.hovered = null;
    this.gestures();
    this.aim();
  }
  private frame() {
    return { width: this.w, height: this.h };
  }
  private systemAt(s: Star): View {
    // An open star makes room for the panel beside it or below it. The map itself never does.
    const p = this.pad();
    return systemView(s.home, this.system!.radius, this.frame(), { ...p, right: this.panel.right, bottom: p.bottom + this.panel.bottom });
  }

  /** Fly along a real route. `landed` is called once, when the destination fills the frame. */
  fly(ids: string[], ms: number, landed: () => void) {
    this.endFlight();
    this.resize(this.host.clientWidth, this.host.clientHeight);
    const stops = ids.map((i) => this.byId.get(i)).filter((s): s is Star => Boolean(s));
    if (!stops.length) return landed();
    const last = stops[stops.length - 1];
    const near = systemView(last.home, 15, { width: this.w || 1000, height: this.h || 600 }, this.pad()).dist * 1.2;
    this.cast = null;
    this.trip = { pose: flightPath(stops.map((s) => s.home)), ids: stops.map((s) => s.id), t: 0, ms, near, after: 0, landed };
    const back = stops.length > 1 && !this.graph.links.some((l) => l.source === stops[0].id && l.target === stops[1].id);
    this.born = -Infinity;
    this.setHighlight(this.trip.ids, back ? -1 : 1);
    for (const s of this.stars) s.alpha = s.goal.alpha;
    this.ripple(stops[0].id);
    this.landing = addTick(this.tick, true);
  }
  endFlight() {
    this.landing?.();
    this.landing = null;
    this.trip = null;
  }
  /** Draw one frame out of sight, so the first real one doesn't wait for the graphics card. */
  rehearse(w: number, h: number) {
    if (this.trip || !this.stars.length) return;
    this.resize(w, h);
    this.born = -Infinity;
    this.animate(performance.now(), 16);
    this.draw(performance.now());
  }

  /* ---------- Building the scene ---------- */

  private glsl(vertexShader: string, fragmentShader: string, uniforms: Record<string, { value: unknown }> = {}) {
    return new ShaderMaterial({ vertexShader, fragmentShader, uniforms: { ...this.shared, ...uniforms }, ...GLSL });
  }
  private add(m: Mesh | LineSegments, order: number) {
    m.frustumCulled = false;
    m.renderOrder = order;
    this.scene.add(m);
  }

  private drop(m: Mesh | LineSegments) {
    this.scene.remove(m);
    m.geometry.dispose();
    (m.material as ShaderMaterial).dispose();
  }

  private scenery() {
    const quad = new PlaneGeometry(2, 2), size = 768, c = (hex: string) => ({ value: new Vector3(...rgb(hex)) });
    this.nebula = new WebGLRenderTarget(size, size, { depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter, colorSpace: NoColorSpace });
    const paint = new ShaderMaterial({ vertexShader: nebulaVert, fragmentShader: nebulaFrag, depthTest: false, depthWrite: false, uniforms: { uDeep: c(SKY.deep), uInk: c(SKY.ink), uIndigo: c(SKY.indigo), uTeal: c(SKY.teal), uRose: c(SKY.rose), uSeed: { value: 3.7 } } });
    const once = new Scene(), m = new Mesh(quad, paint);
    m.frustumCulled = false;
    once.add(m);
    this.renderer.setRenderTarget(this.nebula);
    this.renderer.render(once, new OrthographicCamera(-1, 1, 1, -1, 0, 1));
    this.renderer.setRenderTarget(null);
    paint.dispose();

    this.backdrop = new Mesh(quad, new ShaderMaterial({ vertexShader: nebulaVert, fragmentShader: backdropFrag, depthTest: false, depthWrite: false, uniforms: { uMap: { value: this.nebula.texture }, uShift: { value: new Vector2() }, uAspect: { value: 1 }, uDim: { value: 1 } } }));
    this.add(this.backdrop, 0);

    const g = quads(DUST, { iPos: 3, iA: 4 }), pos = g.getAttribute("iPos"), a = g.getAttribute("iA");
    for (let i = 0; i < DUST; i++) {
      const r = (salt: number) => seeded(`dust${i}`, salt);
      const close = i % 10 < 3; // a few drift through the map itself, for the flight to pass
      pos.setXYZ(i, (r(1) - 0.5) * (close ? 1500 : 3200), (r(2) - 0.5) * (close ? 1100 : 2000), close ? -160 + r(3) * 330 : -1050 + r(3) * 880);
      const bright = r(4) ** 6;
      a.setXYZW(i, (0.72 + bright * 1.1) * (close ? 0.8 : 1), (0.4 + bright * 0.55) * (close ? 0.5 : 1), r(5) ** 3 * 0.8, r(6));
    }
    this.dust = new Mesh(g, this.glsl(dustVert, dustFrag, { uPrevView: { value: new Matrix4() }, uStreak: { value: 0 }, uColor: { value: new Vector3(...rgb(SKY.dust)) } }));
    this.add(this.dust, 1);

    const line: number[] = [], alpha: number[] = [];
    const seg = (x0: number, y0: number, x1: number, y1: number, k: number) => {
      line.push(x0, y0, -190, x1, y1, -190);
      alpha.push(k, k);
    };
    [210, 370, 560, 790, 1080].forEach((r, i) => {
      for (let n = 0; n < 144; n++) {
        const t = (v: number) => (v / 144) * Math.PI * 2;
        if (i % 2 === 0 || n % 3 < 2) seg(Math.cos(t(n)) * r, Math.sin(t(n)) * r, Math.cos(t(n + 1)) * r, Math.sin(t(n + 1)) * r, 0.9);
      }
    });
    for (let n = 0; n < 24; n++) {
      const t = (n / 24) * Math.PI * 2 + 0.13, [c0, s0] = [Math.cos(t), Math.sin(t)];
      seg(c0 * (n % 2 ? 370 : 210), s0 * (n % 2 ? 370 : 210), c0 * 1080, s0 * 1080, n % 2 ? 0.45 : 0.8);
    }
    for (let n = 0; n < 180; n++) {
      const t = (n / 180) * Math.PI * 2, long = n % 5 === 0 ? 12 : 6;
      seg(Math.cos(t) * 560, Math.sin(t) * 560, Math.cos(t) * (560 + long), Math.sin(t) * (560 + long), 1.5);
    }
    const cg = new BufferGeometry();
    cg.setAttribute("position", new BufferAttribute(new Float32Array(line), 3));
    cg.setAttribute("aA", new BufferAttribute(new Float32Array(alpha), 1));
    this.chart = new LineSegments(cg, this.glsl(chartVert, chartFrag, { uColor: { value: new Vector3(...rgb(SKY.line)) }, uAlpha: { value: 0.075 } }));
    this.add(this.chart, 2);
  }

  private build() {
    const { nodes, links } = this.graph;
    this.layout = constellation(this.graph, this.w ? shapeFor(this.w, this.h - this.inset) : "wide");
    const depth = depths(this.graph), old = this.byId;
    const degree = new Map<string, number>();
    for (const l of links) for (const id of [l.source, l.target]) degree.set(id, (degree.get(id) ?? 0) + 1);
    this.stars = nodes.map((n) => {
      const home = this.layout.points[n.id], m = this.mastery[n.id] ?? "untested";
      return {
        id: n.id, name: n.name, home, pos: { ...home }, from: home, r: 5 + Math.min(2.2, (degree.get(n.id) ?? 0) * 0.42), seed: seeded(n.id, 5), dotted: !n.fromNotes, delay: Math.min(420, (depth[n.id] ?? 0) * 70),
        degree: degree.get(n.id) ?? 0, mastery: m, color: rgb(STAR[m]), alpha: old.has(n.id) ? 1 : 0, active: 0, ripple: -1, goal: { alpha: 1, active: 0 },
      };
    });
    this.byId = new Map(this.stars.map((s) => [s.id, s]));
    this.links = links.flatMap((l) => {
      const a = this.byId.get(l.source), b = this.byId.get(l.target);
      return a && b ? [{ a, b, lit: 0, alpha: 0, goal: { lit: 0, alpha: 1 } }] : [];
    });
    for (const m of [this.starMesh, this.linkMesh]) if (m) this.drop(m);
    this.linkMesh = new Mesh(quads(this.links.length, { iFrom: 3, iTo: 3, iColA: 3, iColB: 3, iS: 4, iBow: 1 }), this.glsl(linkVert, linkFrag, { uFlow: { value: 1 }, uRoute: { value: new Vector3(...rgb(SKY.route)) } }));
    this.starMesh = new Mesh(quads(this.stars.length, { iPos: 3, iColor: 3, iA: 4, iB: 4 }), this.glsl(starVert, starFrag));
    this.add(this.linkMesh, 3);
    this.add(this.starMesh, 5);
    this.tie();
    this.cast = null;
    if (this.system && !this.byId.has(this.system.id)) this.system = null;
    if (this.w) this.frameUp(true);
  }

  /** Tie the links to the stars where they now rest. */
  private tie() {
    const index = new Map(this.stars.map((s, i) => [s, i]));
    this.reins = this.springy && this.stars.length ? new Reins(this.stars.map((s) => s.home), this.links.map((l) => [index.get(l.a)!, index.get(l.b)!])) : null;
    this.dirty = true;
  }
  /** Where a star is, once the pointer has pulled it about. */
  private place(s: Star, i = this.reins ? this.stars.indexOf(s) : 0): Point {
    const b = this.reins?.bobs[i];
    return b ? { x: s.pos.x + b.x, y: s.pos.y + b.y, z: s.pos.z } : s.pos;
  }
  private strain(ms: number): boolean {
    if (!this.reins) return false;
    if (this.system || this.cast || this.morph < 1) {
      this.reins.still();
      return false;
    }
    const at = this.pointer, k = focal(this.h) / this.view.dist;
    return this.reins.step(ms, this.stars.map((s) => {
      if (!at) return null;
      const p = this.project(s.pos);
      return { x: (at.x - p.x) / k, y: (p.y - at.y) / k };
    }), 1 / k);
  }

  private label() {
    const inSystem = this.system;
    this.names.set(this.graph.nodes.map((n) => {
      const role = !inSystem ? "" : inSystem.prerequisites.includes(n.id) ? ", prerequisite" : inSystem.dependents.includes(n.id) ? ", builds on this" : "";
      return { id: n.id, name: n.name, label: `${n.name}, ${MASTERY_LABEL[this.mastery[n.id] ?? "untested"].toLowerCase()}${n.fromNotes ? "" : ", not in your notes"}${role}` };
    }));
    this.dirty = true;
  }

  private buildSystem(centre: Star) {
    this.orbitMeshes.forEach((m) => this.drop(m));
    this.orbitMeshes = [];
    const sys = this.system!, { u, v } = this.plane();
    this.planets = [];
    sys.orbits.forEach((o, ring) => {
      const phase = (o.kind === "prerequisite" ? Math.PI + 0.3 : -0.3) + ring * 0.35;
      o.ids.forEach((id, i) => {
        const star = this.byId.get(id);
        if (star) this.planets.push({ star, kind: o.kind, ring, radius: o.radius, angle: phase + (i / o.ids.length) * Math.PI * 2, active: 0 });
      });
      const N = 160, pos: number[] = [], out: number[] = [], side: number[] = [], t: number[] = [], idx: number[] = [];
      for (let i = 0; i <= N; i++) {
        const a = (i / N) * Math.PI * 2, d = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a));
        for (const s of [-1, 1]) {
          pos.push(centre.home.x + d.x * o.radius, centre.home.y + d.y * o.radius, centre.home.z + d.z * o.radius);
          out.push(d.x, d.y, d.z);
          side.push(s);
          t.push(i / N);
        }
        if (i < N) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
      }
      const g = new BufferGeometry();
      g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
      g.setAttribute("aOut", new BufferAttribute(new Float32Array(out), 3));
      g.setAttribute("aSide", new BufferAttribute(new Float32Array(side), 1));
      g.setAttribute("aT", new BufferAttribute(new Float32Array(t), 1));
      g.setIndex(idx);
      for (const half of [-1, 1]) {
        const m = new Mesh(half < 0 ? g : g.clone(), this.glsl(orbitVert, orbitFrag, {
          uSun: { value: new Vector3(centre.home.x, centre.home.y, centre.home.z) }, uShift: { value: new Vector3() }, uAlpha: { value: 0 }, uGrow: { value: 1 }, uHalf: { value: half }, uReach: { value: o.radius },
          uDash: { value: o.kind === "dependent" ? Math.round(o.radius * 2.6) : 0 }, uColor: { value: new Vector3(...rgb(o.kind === "prerequisite" ? "#b9c4ff" : "#8f9be0")) },
        }));
        m.material.side = 2;
        this.add(m, half < 0 ? 4 : 6);
        this.orbitMeshes.push(m);
      }
    });
    this.label();
  }
  /** The orbit plane: leaning back from the viewer, with a slight roll. */
  private plane() {
    const s = orbitTilt({ width: this.w || 2, height: this.h || 1 }), roll = 0.09;
    const u = new Vector3(Math.cos(roll), Math.sin(roll), 0), v = new Vector3(-Math.sin(roll) * s, Math.cos(roll) * s, -Math.sqrt(1 - s * s));
    return { u, v };
  }

  /* ---------- Size and framing ---------- */

  private pad() {
    const roomy = this.w >= 640, extra = roomy ? this.margin : 0;
    return { x: (roomy ? 62 : 44) + extra, top: (roomy ? 34 : 26) + extra, bottom: (roomy ? 46 : 38) + this.inset };
  }
  private resize(w: number, h: number) {
    if (w < 2 || h < 2 || (w === this.w && h === this.h)) return;
    const first = !this.w;
    // A taller or shorter frame shows more or less sky, not a bigger or smaller one.
    if (!first) this.view = { ...this.view, dist: (this.view.dist * focal(h)) / focal(this.h) };
    [this.w, this.h] = [w, h];
    this.dpr = Math.min(window.devicePixelRatio || 1, this.slow > 1 ? 1 : this.slow ? 1.5 : 2);
    this.applySize();
    this.names.resized();
    this.frameUp(first);
    this.measureOverlays();
  }
  private applySize() {
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(this.w, this.h, false);
    this.renderer.getDrawingBufferSize(this.shared.uRes.value);
    this.shared.uDpr.value = this.dpr;
    this.camera.aspect = this.w / this.h;
    ((this.backdrop.material as ShaderMaterial).uniforms.uAspect.value as number) = this.w / this.h;
    this.dirty = true;
  }
  /**
   * Re-plan for the frame: a new shape of frame gets a new arrangement, and the stars glide to it. Never while a star
   * is open, though: then only the camera adjusts, and the map is arranged again on the way out.
   */
  private frameUp(jump: boolean) {
    const shape = shapeFor(this.w, this.h - this.inset);
    if (this.stars.length && shape !== this.layout.shape && (jump || !this.system)) {
      this.layout = constellation(this.graph, shape);
      for (const s of this.stars) {
        s.from = { ...s.pos };
        s.home = this.layout.points[s.id];
      }
      this.tie();
      this.morph = jump || this.still ? 1 : 0;
      if (this.morph) for (const s of this.stars) s.pos = { ...s.home };
    }
    this.home = fitView(Object.values(this.layout.points), this.frame(), this.pad());
    if (this.system) {
      const s = this.byId.get(this.system.id);
      if (s) {
        // Arriving from a link to one concept: show the whole map for a moment, then go in.
        if (jump) {
          this.view = this.home;
          this.tween = null;
          this.cast = null;
          const was = this.spots();
          this.buildSystem(s);
          this.cast = { centre: s, planets: this.planets, leaving: [], was, opening: true };
          this.go(this.systemAt(s), 1300);
        } else {
          this.buildSystem(s);
          if (this.cast) this.cast.planets = this.planets;
          this.go(this.systemAt(s), 300);
        }
      }
    } else if (this.followed && !jump) this.follow(this.followed);
    else if (!this.touched || jump) this.go(this.home, jump ? 0 : 420);
    if (jump && this.followed) this.follow(this.followed);
    this.dirty = true;
  }
  /** Move the camera. Asked again part-way, it bends towards the new place instead of starting over. */
  private go(to: View, ms?: number) {
    this.glide = { x: 0, y: 0, mode: "none" };
    if (this.still || ms === 0) {
      this.view = to;
      this.tween = null;
      this.settled();
    } else if (this.tween && this.cast && this.tween.t > 0 && this.tween.t < 1) {
      this.tween.to = to;
      this.tween.way = move(this.tween.from, to);
    } else {
      const way = move(this.view, to);
      this.tween = { from: this.view, to, way, t: 0, ms: ms ?? Math.min(1150, Math.max(520, 460 + way.length * 270)) };
      this.eased = 0;
    }
    this.dirty = true;
  }
  /** Everyone is in place: from here on they are drawn where they really are. */
  private settled() {
    this.eased = 1;
    if (!this.cast) return;
    const orbiting = new Set(this.system ? this.planets.map((p) => p.star.id) : []);
    for (const s of this.stars) s.alpha = orbiting.has(s.id) ? 0 : s.goal.alpha;
    this.cast = null;
  }

  /* ---------- Changing places ---------- */

  /** Where every concept in play is drawn right now, wherever it is on its way to. */
  private spots(): Map<string, Spot> {
    const out = new Map<string, Spot>();
    if (!this.w) return out;
    for (const s of this.stars) {
      const p = see(this.view, s.pos, this.frame());
      out.set(s.id, { x: p.x, y: p.y, r: s.r * p.k, planet: 0, alpha: s.alpha });
    }
    if (this.system) for (const p of this.planets) {
      const q = see(this.view, this.planetAt(p), this.frame());
      out.set(p.star.id, { x: q.x, y: q.y, r: PLANET * q.k, planet: 1, alpha: 1 });
    }
    for (const [id, spot] of this.moving()) out.set(id, spot);
    return out;
  }
  /**
   * Concepts on their way between the map and an orbit. Each keeps its place relative to the star at the centre, so a
   * prerequisite is seen to come in from where it sits on the map, and to go back there.
   */
  private moving(): Map<string, Spot> {
    const out = new Map<string, Spot>(), c = this.cast, to = this.tween?.to;
    if (!c || !to || !this.w) return out;
    const e = this.eased, f = this.frame(), began = c.was.get(c.centre.id), here = see(this.view, c.centre.pos, f), there = see(to, c.centre.home, f);
    if (!began) return out;
    // Taking over from another system, the new centre grows out of the planet that was clicked.
    const centre: Spot = c.opening && began.planet > 0
      ? { x: mix(began.x, there.x, e), y: mix(began.y, there.y, e), r: mix(began.r, c.centre.r * there.k, e), planet: began.planet * (1 - smooth(0.1, 0.6, e)), alpha: 1 }
      : { x: here.x, y: here.y, r: c.centre.r * here.k, planet: 0, alpha: 1 };
    out.set(c.centre.id, centre);
    for (const p of c.planets) {
      const from = c.was.get(p.star.id);
      if (!from) continue;
      const goal = see(to, c.opening ? this.planetAt(p) : p.star.home, f), size = c.opening ? PLANET : p.star.r;
      out.set(p.star.id, {
        x: centre.x + mix(from.x - began.x, goal.x - there.x, e), y: centre.y + mix(from.y - began.y, goal.y - there.y, e), r: mix(from.r, size * goal.k, e),
        planet: c.opening ? mix(from.planet, 1, smooth(0.25, 0.8, e)) : from.planet * (1 - smooth(0.2, 0.75, e)), alpha: mix(from.alpha, c.opening ? 1 : p.star.goal.alpha, e),
      });
    }
    for (const s of c.leaving) {
      const from = c.was.get(s.id);
      if (from) out.set(s.id, { ...from, x: from.x + (from.x - began.x) * e * 0.7, y: from.y + (from.y - began.y) * e * 0.7, alpha: from.alpha * (1 - smooth(0, 0.4, e)) });
    }
    return out;
  }

  /** Bring a star reached by keyboard into frame if zooming has pushed it out. */
  private reveal(id: string) {
    const s = this.byId.get(id);
    if (!s || !this.w || !this.touched) return;
    const p = this.project(s.pos);
    if (p.x > 40 && p.x < this.w - 40 && p.y > 40 && p.y < this.h - 40 - this.inset) return;
    const v = this.tween?.to ?? this.view;
    this.go({ ...v, x: s.home.x, y: s.home.y }, 320);
  }

  /* ---------- Input ---------- */

  private gestures() {
    // At rest the page scrolls under a finger as usual. Once zoomed in, the finger moves the map.
    this.host.style.touchAction = this.mode === "map" && !this.system && this.touched ? "none" : "pan-y";
    this.host.style.cursor = this.hovered ? "pointer" : this.mode === "map" && this.drag !== "none" ? "grab" : "default";
  }
  private controls() {
    return {
      pick: (x: number, y: number) => this.names.at(x, y),
      point: (at: Vec | null) => {
        this.pointer = at;
      },
      hover: (id: string | null) => {
        if (id === this.hovered) return;
        this.hovered = id;
        this.gestures();
        this.aim();
      },
      tap: (id: string) => {
        this.ripple(id);
        this.on.select?.(id);
      },
      dragMode: (shift: boolean): DragMode => {
        if (this.mode !== "map") return "none";
        if (this.system) return "rotate";
        return shift ? (this.drag === "pan" ? "rotate" : "pan") : this.drag;
      },
      drag: (mode: DragMode, dx: number, dy: number) => {
        if (this.cast) return;
        this.tween = null;
        this.pull(mode, dx, dy);
      },
      release: (x: number, y: number, mode: DragMode) => {
        const past = this.raw;
        this.raw = null;
        if (this.cast) return;
        if (past && this.beyond()) this.go(this.within(this.view), 420);
        else if (!this.still && mode !== "none") this.glide = { x, y, mode };
      },
      zoom: (factor: number, x: number, y: number) => {
        if (this.mode !== "map" || this.system) return false;
        const v = this.tween?.to ?? this.view, k = focal(this.h) / v.dist;
        const next = clampView({ ...v, dist: v.dist / factor }, { w: this.layout.width, h: this.layout.height }, this.home);
        if (Math.abs(next.dist - v.dist) < 0.5) return false;
        // Zoom about the pointer: what is under it stays under it.
        const k2 = focal(this.h) / next.dist, ox = x - this.w / 2, oy = this.h / 2 - y;
        next.x += ox / k - ox / k2;
        next.y += oy / k - oy / k2;
        this.touched = true;
        this.gestures();
        this.go(clampView(next, { w: this.layout.width, h: this.layout.height }, this.home), 130);
        return true;
      },
    };
  }
  /** The nearest view to this one that stays on the map. */
  private within(v: View): View {
    if (this.system) return { ...v, yaw: Math.min(0.7, Math.max(-0.7, v.yaw)), pitch: Math.min(0.45, Math.max(-0.45, v.pitch)) };
    return clampView(v, { w: this.layout.width, h: this.layout.height }, this.home);
  }
  private beyond() {
    const v = this.view, w = this.within(v);
    return Math.hypot(v.x - w.x, v.y - w.y) > 0.5 || Math.hypot(v.yaw - w.yaw, v.pitch - w.pitch) > 0.004;
  }
  private shifted(v: View, mode: DragMode, dx: number, dy: number): View {
    const k = focal(this.h) / v.dist;
    return mode === "rotate" ? { ...v, yaw: v.yaw - dx * 0.0045, pitch: v.pitch + dy * 0.0045 } : { ...v, x: v.x - dx / k, y: v.y + dy / k };
  }
  /** Follow the finger. Past the edge of the map it gives way a little, and springs back when let go. */
  private raw: View | null = null;
  private pull(mode: DragMode, dx: number, dy: number) {
    this.touched = this.touched || !this.system;
    this.raw = this.shifted(this.raw ?? this.view, mode, dx, dy);
    const raw = this.raw, edge = this.within(raw), give = (110 * this.view.dist) / focal(this.h);
    this.view = this.still ? edge : { ...edge, x: stretch(raw.x, edge.x, give), y: stretch(raw.y, edge.y, give), yaw: stretch(raw.yaw, edge.yaw, 0.16), pitch: stretch(raw.pitch, edge.pitch, 0.12) };
    this.gestures();
    this.dirty = true;
  }
  private coast(mode: DragMode, dx: number, dy: number) {
    const next = this.shifted(this.view, mode, dx, dy), edge = this.within(next);
    // Reaching the edge ends the glide there.
    if (mode === "pan" && Math.hypot(next.x - edge.x, next.y - edge.y) > 0.5) this.glide.mode = "none";
    this.view = edge;
    this.dirty = true;
  }

  /** Decide how bright everything should be. The frames in between are eased by `animate`. */
  private aim() {
    const hi = this.highlight ? new Set(this.highlight) : null;
    const eye = this.hovered ?? this.focused ?? (this.system ? null : this.active);
    const sys = this.system?.id ?? null;
    for (const s of this.stars) {
      s.goal.alpha = sys ? (s.id === sys ? 1 : this.planets.some((p) => p.star === s) ? 0 : 0.22) : !hi || hi.has(s.id) || s.id === eye || s.id === this.active ? 1 : 0.4;
      s.goal.active = sys ? 0 : s.id === this.active || s.id === this.focused ? 1 : s.id === this.hovered ? 0.7 : 0;
      if (this.trip) s.goal.active = 0;
    }
    for (const l of this.links) {
      const route = hi?.has(l.a.id) && hi.has(l.b.id), mark = this.hovered ?? this.focused ?? (hi || sys ? null : this.active), touch = mark && (l.a.id === mark || l.b.id === mark);
      const own = sys && (l.a.id === sys || l.b.id === sys);
      l.goal.lit = sys ? 0 : route ? 1 : touch ? 0.6 : 0;
      l.goal.alpha = sys ? (own ? 0 : 0.04) : hi && !route ? (touch ? 0.7 : 0.26) : 1;
    }
    if (this.linkMesh) (this.linkMesh.material as ShaderMaterial).uniforms.uFlow.value = this.flow;
    this.dirty = true;
  }

  /* ---------- Each frame ---------- */

  private tick = (now: number, dt: number) => {
    if (this.dead || (!this.visible && !this.trip) || !this.w || !this.stars.length) return;
    if (!this.still) this.shared.uTime.value += dt / 1000;
    const busy = this.animate(now, dt);
    if (!busy) {
      if (this.still) return;
      // At rest: a slow twinkle, a little quicker while light runs along a route.
      if (now - this.drawn < (this.highlight ? 33 : 66)) return;
    }
    this.draw(now);
    if (busy) this.pace(dt);
  };

  /** Drop the resolution on a device that can't keep up. */
  private lag = 0;
  private pace(dt: number) {
    this.lag = this.lag * 0.94 + (dt > 30 ? 0.06 : 0);
    if (this.lag > 0.55 && this.slow < 2 && this.dpr > 1) {
      this.slow++;
      this.lag = 0;
      this.dpr = this.slow > 1 ? 1 : Math.min(this.dpr, 1.5);
      this.applySize();
    }
  }

  private animate(now: number, dt: number): boolean {
    let busy = this.dirty;
    this.dirty = false;
    const ease = (a: number, b: number, ms: number) => {
      if (this.still || Math.abs(a - b) < 0.004) return b;
      busy = true;
      return a + (b - a) * (1 - Math.exp(-dt / ms));
    };
    if (this.born < 0 && this.born !== -Infinity) this.born = now;
    const age = this.still ? 1e6 : now - this.born;
    if (age < 1400) busy = true;

    if (this.morph < 1) {
      this.morph = Math.min(1, this.morph + dt / 620);
      const k = easeInOut(this.morph);
      for (const s of this.stars) s.pos = { x: s.from.x + (s.home.x - s.from.x) * k, y: s.from.y + (s.home.y - s.from.y) * k, z: s.from.z + (s.home.z - s.from.z) * k };
      busy = true;
    }
    if (this.tween) {
      const w = this.tween;
      w.t = Math.min(1, w.t + dt / w.ms);
      this.eased = w.ms < 200 ? easeOut(w.t) : settle(w.t);
      this.view = w.way.at(this.eased);
      busy = true;
      if (w.t >= 1) {
        this.tween = null;
        this.settled();
      }
    } else if (this.glide.mode !== "none") {
      this.coast(this.glide.mode, (this.glide.x * dt) / 16, (this.glide.y * dt) / 16);
      const k = Math.exp(-dt / 130);
      this.glide.x *= k;
      this.glide.y *= k;
      if (Math.hypot(this.glide.x, this.glide.y) < 0.15) this.glide.mode = "none";
      busy = true;
    }
    if (this.sway && !this.touched && !this.still && !this.system) {
      this.view = { ...this.view, yaw: Math.sin(this.shared.uTime.value * 0.22) * 0.16, pitch: Math.sin(this.shared.uTime.value * 0.17 + 1) * 0.05 };
      busy = true;
    }

    if (this.strain(dt)) busy = true;

    for (const s of this.stars) {
      const seen = age >= 1e6 ? 1 : smooth(s.delay, s.delay + 420, age);
      s.alpha = this.born === -Infinity || seen >= 1 ? ease(s.alpha, s.goal.alpha, 130) : s.goal.alpha * seen;
      s.active = ease(s.active, s.goal.active, 90);
      const c = rgb(STAR[s.mastery]);
      s.color = [ease(s.color[0], c[0], 260), ease(s.color[1], c[1], 260), ease(s.color[2], c[2], 260)];
      if (s.ripple >= 0) {
        s.ripple = this.still ? -1 : s.ripple + dt / 1000;
        if (s.ripple >= 1) s.ripple = -1;
        busy = true;
      }
    }
    for (const l of this.links) {
      l.lit = ease(l.lit, l.goal.lit, 140);
      l.alpha = ease(l.alpha, l.goal.alpha * Math.min(l.a.alpha / Math.max(0.3, l.a.goal.alpha), l.b.alpha / Math.max(0.3, l.b.goal.alpha), 1), 160);
    }
    this.open = this.cast ? (this.cast.opening ? this.eased : 1 - this.eased) : this.system ? 1 : 0;
    if (this.system && !this.still) {
      // Orbits wait while a planet is being read, so it can always be caught.
      const reading = this.planets.some((p) => p.star.id === this.hovered || p.star.id === this.focused);
      if (!reading) this.spin += dt / 1000;
      busy = true;
    }
    for (const p of this.planets) p.active = ease(p.active, p.star.id === this.hovered || p.star.id === this.focused ? 1 : 0, 90);

    if (this.trip) {
      const t = this.trip;
      if (t.t < 1) {
        t.t = Math.min(1, t.t + dt / t.ms);
        if (t.t >= 1) {
          this.ripple(t.ids[t.ids.length - 1]);
          t.landed();
        }
      } else t.after += dt;
      busy = true;
    }
    return busy;
  }

  private planetAt(p: Planet): Point {
    const { u, v } = this.plane(), c = (this.byId.get(this.system?.id ?? "") ?? this.cast?.centre)?.home ?? { x: 0, y: 0, z: 0 };
    const a = p.angle + this.spin * (0.075 / (1 + p.ring * 0.35)), r = p.radius;
    return { x: c.x + (u.x * Math.cos(a) + v.x * Math.sin(a)) * r, y: c.y + (u.y * Math.cos(a) + v.y * Math.sin(a)) * r, z: c.z + (u.z * Math.cos(a) + v.z * Math.sin(a)) * r };
  }

  private aimCamera() {
    const cam = this.camera, dust = (this.dust.material as ShaderMaterial).uniforms;
    if (this.trip) {
      const t = this.trip, near = t.near * (1 - 0.05 * easeOut(Math.min(1, t.after / 2600)));
      const put = (p: Pose) => {
        cam.position.copy(p.pos);
        cam.up.set(0, 1, 0);
        cam.lookAt(p.look);
        cam.fov = p.fov;
        cam.updateProjectionMatrix();
        cam.updateMatrixWorld();
      };
      // Streaks are a true 40 ms exposure of the camera's own movement.
      put(t.pose(t.t - 40 / t.ms, t.near));
      dust.uPrevView.value.copy(cam.matrixWorldInverse);
      const now = t.pose(t.t, near);
      put(now);
      dust.uStreak.value = Math.min(1, now.speed * 1.4);
      return;
    }
    const v = this.view, cp = Math.cos(v.pitch);
    cam.position.set(v.x + Math.sin(v.yaw) * cp * v.dist, v.y + Math.sin(v.pitch) * v.dist, v.z + Math.cos(v.yaw) * cp * v.dist);
    cam.up.set(0, 1, 0);
    cam.lookAt(v.x, v.y, v.z);
    if (cam.fov !== FOV) cam.fov = FOV;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    dust.uPrevView.value.copy(cam.matrixWorldInverse);
    dust.uStreak.value = 0;
  }

  private scratch = new Vector3();
  private project(p: Point) {
    const v = this.scratch.set(p.x, p.y, p.z).applyMatrix4(this.camera.matrixWorldInverse), depth = -v.z;
    v.applyMatrix4(this.camera.projectionMatrix);
    return { x: (v.x * 0.5 + 0.5) * this.w, y: (0.5 - v.y * 0.5) * this.h, depth, k: focal(this.h, this.camera.fov) / Math.max(1, depth) };
  }

  private draw(now: number) {
    this.drawn = now;
    this.aimCamera();
    const cam = this.camera;
    ((this.backdrop.material as ShaderMaterial).uniforms.uShift.value as Vector2).set(cam.position.x * 0.00009 - this.view.yaw * 0.05, cam.position.y * 0.00009 + this.view.pitch * 0.04).clampScalar(-0.06, 0.06);
    (this.backdrop.material as ShaderMaterial).uniforms.uDim.value = 1 - 0.12 * this.open;

    const moving = this.moving(), k = focal(this.h) / this.view.dist;
    const sg = this.starMesh!.geometry, pos = sg.getAttribute("iPos"), col = sg.getAttribute("iColor"), A = sg.getAttribute("iA"), B = sg.getAttribute("iB");
    this.stars.forEach((s, i) => {
      const m = moving.get(s.id), here = m ? at(this.view, m.x, m.y, this.frame()) : this.place(s, i), b = this.reins?.bobs[i];
      pos.setXYZ(i, here.x, here.y, here.z);
      col.setXYZ(i, ...s.color);
      // A star swells a little as it strains, the way something under load does.
      A.setXYZW(i, m ? m.r / k : s.r * (b ? 1 + 0.2 * Math.min(1, (Math.hypot(b.x, b.y) * k) / FEEL.give) : 1), STATE[s.mastery], s.active, m ? m.alpha * (1 - m.planet) : s.alpha);
      B.setXYZW(i, s.ripple, s.seed, s.dotted ? 1 : 0, 3.6);
    });
    for (const a of [pos, col, A, B]) a.needsUpdate = true;

    const lg = this.linkMesh!.geometry, f = lg.getAttribute("iFrom"), t = lg.getAttribute("iTo"), ca = lg.getAttribute("iColA"), cb = lg.getAttribute("iColB"), S = lg.getAttribute("iS"), W = lg.getAttribute("iBow");
    const soft = (c: RGB): RGB => [c[0] * 0.45 + 0.24, c[1] * 0.45 + 0.27, c[2] * 0.45 + 0.42];
    const drawn = (s: Star) => {
      const m = moving.get(s.id);
      return m ? at(this.view, m.x, m.y, this.frame()) : this.place(s);
    };
    this.links.forEach((l, i) => {
      const a = drawn(l.a), b = drawn(l.b);
      f.setXYZ(i, a.x, a.y, a.z);
      t.setXYZ(i, b.x, b.y, b.z);
      ca.setXYZ(i, ...soft(l.a.color));
      cb.setXYZ(i, ...soft(l.b.color));
      const clear = (s: Star) => (moving.has(s.id) ? moving.get(s.id)!.r / k : s.r) * (s.dotted ? 3.1 : s.mastery === "green" || s.mastery === "amber" ? 2.4 : 1.7) + 1;
      // From inside a system, links stop at the outer orbit instead of cutting across it.
      const edge = (s: Star) => (s.id === this.system?.id && !this.cast ? this.system.radius + 7 : clear(s));
      // Pulled tight, a link shows it.
      const rope = this.reins?.ropes[i], load = rope?.strain ?? 0;
      S.setXYZW(i, l.lit, l.alpha * 0.86 + (1 - l.alpha * 0.86) * load * 0.75, edge(l.a), edge(l.b));
      W.setX(i, rope?.bow ?? 0);
    });
    for (const a of [f, t, ca, cb, S, W]) a.needsUpdate = true;

    this.drawSystem(moving, k);
    this.renderer.render(this.scene, cam);
    this.placeNames(moving, k);
    if (!this.painted) {
      this.painted = true;
      this.on.painted?.();
    }
  }

  private drawSystem(moving: Map<string, Spot>, k: number) {
    const centre = this.byId.get(this.system?.id ?? "") ?? this.cast?.centre, mid = centre && moving.get(centre.id);
    const sun = !centre ? null : mid ? at(this.view, mid.x, mid.y, this.frame()) : centre.home;
    // The orbits are drawn once there is something nearly on them.
    const shown = smooth(0.5, 1, this.open);
    for (const m of this.orbitMeshes) {
      const u = (m.material as ShaderMaterial).uniforms;
      u.uAlpha.value = 0.62 * shown;
      u.uGrow.value = 0.86 + 0.14 * shown;
      if (centre && sun) (u.uShift.value as Vector3).set(sun.x - centre.home.x, sun.y - centre.home.y, sun.z - centre.home.z);
      m.visible = shown > 0.01;
    }
    type Body = { star: Star; at: Point; r: number; active: number; alpha: number };
    const bodies: Body[] = this.cast
      ? [...moving].flatMap(([id, m]) => (m.planet > 0.01 ? [{ star: this.byId.get(id)!, at: at(this.view, m.x, m.y, this.frame()), r: m.r / k, active: 0, alpha: m.planet * m.alpha }] : []))
      : this.system ? this.planets.map((p) => ({ star: p.star, at: this.planetAt(p), r: PLANET, active: p.active, alpha: 1 })) : [];
    const g = this.planetMesh.geometry as InstancedBufferGeometry;
    g.instanceCount = Math.min(MAX_PLANETS, bodies.length);
    if (!bodies.length || !centre || !sun) return;
    const mat = this.planetMesh.material as ShaderMaterial;
    (mat.uniforms.uSun.value as Vector3).set(sun.x, sun.y, sun.z);
    mat.uniforms.uSunR.value = mid ? mid.r / k : centre.r;
    const pos = g.getAttribute("iPos"), col = g.getAttribute("iColor"), A = g.getAttribute("iA");
    bodies.slice(0, MAX_PLANETS).forEach((b, i) => {
      pos.setXYZ(i, b.at.x, b.at.y, b.at.z);
      col.setXYZ(i, ...b.star.color);
      A.setXYZW(i, b.r, STATE[b.star.mastery], b.active, b.alpha);
    });
    for (const a of [pos, col, A]) a.needsUpdate = true;
  }

  /** Focus returns once the star's button is back on the map. */
  private returnFocus() {
    const id = this.back;
    this.back = null;
    if (id && !this.system && (this.names.hasFocus || !document.activeElement || document.activeElement === document.body)) this.names.focusOn(id);
  }

  private placeNames(moving: Map<string, Spot>, scale: number) {
    const anchors: Anchor[] = [], captions: { kind: "prerequisite" | "dependent"; x: number; y: number }[] = [];
    const frame = { width: this.w, height: this.h, top: 0, bottom: this.inset };
    if (this.trip) {
      this.trip.ids.forEach((id) => {
        const s = this.byId.get(id)!, p = this.project(s.pos);
        if (p.depth > 20) anchors.push({ id, x: p.x, y: p.y, r: Math.max(6, s.r * p.k) * 1.5, state: "path", must: false });
      });
      anchors.reverse();
    } else if (this.system || (this.cast && this.eased < 0.72)) {
      // While they change places, names travel with their concepts.
      const c = this.byId.get(this.system?.id ?? "") ?? this.cast!.centre, own = moving.get(c.id), p = own ?? this.project(c.pos), near = this.open > 0.62;
      anchors.push({ id: c.id, x: p.x, y: p.y, r: (own?.r ?? c.r * scale) * (near ? 1.36 : 2.2), state: near ? "centre" : "active", must: true });
      const { u, v } = this.plane();
      for (const kind of ["prerequisite", "dependent"] as const) {
        const orbit = this.system?.orbits.find((o) => o.kind === kind);
        if (!orbit || this.open < 0.97) continue;
        const a = kind === "prerequisite" ? 2.25 : 0.9;
        const r = kind === "prerequisite" ? orbit.radius : this.system!.radius;
        const q = this.project({ x: c.home.x + (u.x * Math.cos(a) + v.x * Math.sin(a)) * r, y: c.home.y + (u.y * Math.cos(a) + v.y * Math.sin(a)) * r, z: c.home.z + (u.z * Math.cos(a) + v.z * Math.sin(a)) * r });
        captions.push({ kind, x: q.x, y: q.y });
      }
      if (this.cast) {
        for (const pl of this.cast.planets) {
          const m = moving.get(pl.star.id);
          if (m) anchors.push({ id: pl.star.id, x: m.x, y: m.y, r: Math.max(7, m.r) * mix(2.05, 1.55, m.planet), state: "planet", must: false });
        }
      } else for (const pl of [...this.planets].sort((x, y) => y.active - x.active || x.ring - y.ring)) {
        const q = this.project(this.planetAt(pl));
        anchors.push({ id: pl.star.id, x: q.x, y: q.y, r: Math.max(7, PLANET * q.k) * 1.55, state: "planet", must: pl.star.id === this.hovered || pl.star.id === this.focused });
      }
    } else {
      const hi = this.highlight ? new Set(this.highlight) : null, eye = this.hovered ?? this.focused;
      const rank = (s: Star) => (s.id === eye ? 100 : s.id === this.active ? 90 : 0) + (hi?.has(s.id) ? 40 : 0) + (s.mastery === "gap" ? 12 : s.mastery === "amber" ? 6 : 0) + s.degree;
      for (const s of [...this.stars].sort((a, b) => rank(b) - rank(a) || a.id.localeCompare(b.id))) {
        const own = moving.get(s.id), p = this.project(s.pos), b = this.reins?.bobs[this.stars.indexOf(s)], on = s.id === eye || s.id === this.active;
        if (p.depth < 10) continue;
        anchors.push({ id: s.id, x: own?.x ?? p.x, y: own?.y ?? p.y, r: Math.max(3.6, own?.r ?? s.r * p.k) * (on ? 3.9 : s.mastery === "green" || s.mastery === "amber" ? 2.05 : s.dotted ? 2.5 : 1.35), state: on ? "active" : hi?.has(s.id) ? "path" : hi ? "dim" : "plain", must: on, dx: b && b.x * p.k, dy: b && -b.y * p.k });
      }
    }
    const spot = new Map(anchors.map((a) => [a.id, a]));
    const beams = this.links.flatMap((l): Beam[] => {
      const a = l.goal.lit === 1 && spot.get(l.a.id), b = l.goal.lit === 1 && spot.get(l.b.id);
      return a && b ? [[a.x, a.y, b.x, b.y]] : [];
    });
    this.names.place(anchors, frame, this.keepClear, captions, beams);
    if (this.back && !this.cast) this.returnFocus();
  }

  dispose() {
    this.dead = true;
    this.landing?.();
    for (const off of this.off) off();
    this.names.dispose();
    this.scene.traverse((o) => {
      if (o instanceof Mesh || o instanceof LineSegments) {
        o.geometry.dispose();
        (o.material as ShaderMaterial).dispose();
      }
    });
    this.nebula?.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }
}
