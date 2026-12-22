"use client";

import { useId, useImperativeHandle, useRef, type Ref } from "react";
import { curl, type Rig } from "./actor";
import { arm, C, CURLS, FINGERS, HIP, mirrored, NECK, SKULL, TORSO } from "./build";
import { EYE, eyeShape, MOUTH_Y, mouthShape } from "./face";

export type Puppet = { apply(r: Rig): void };

type P = { x: number; y: number };
const f = (v: number) => v.toFixed(2);
const mid = (a: P, b: P, t = 0.5): P => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

/** An arm on paper: the sleeve up to the cuff, the cuff, and where the hand hangs. In body space, y down. */
function armAt(r: Rig, side: "a" | "b", lift: number) {
  const a = arm(r, side, lift), flip = (p: P): P => ({ x: p.x, y: HIP - p.y }), S = flip(a.from), K = flip(a.pull), H = flip(a.to);
  const cut = (t: number) => { const u = mid(S, K, t), v = mid(K, H, t); return { a: u, end: mid(u, v, t) }; };
  const q = cut(0.86), c = cut(0.8).end;
  return { sleeve: `M${f(S.x)} ${f(S.y)}Q${f(q.a.x)} ${f(q.a.y)} ${f(q.end.x)} ${f(q.end.y)}`, cuff: `M${f(c.x)} ${f(c.y)}L${f(q.end.x)} ${f(q.end.y)}`, wrist: cut(0.9).end, turn: (Math.atan2(H.y - K.y, H.x - K.x) * 180) / Math.PI + 90 };
}

/** A smooth line through a few points. */
export function through(p: [number, number][]): string {
  let d = `M${f(p[0][0])} ${f(p[0][1])}`;
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], e = p[Math.min(p.length - 1, i + 2)];
    d += `C${f(b[0] + (c[0] - a[0]) / 6)} ${f(b[1] + (c[1] - a[1]) / 6)} ${f(c[0] - (e[0] - b[0]) / 6)} ${f(c[1] - (e[1] - b[1]) / 6)} ${f(c[0])} ${f(c[1])}`;
  }
  return d;
}

/** Drawn pointing up from the wrist. */
function Hand({ side, at }: { side: "a" | "b"; at: (k: string) => (el: SVGElement | null) => void }) {
  return (
    <g ref={at(`hand-${side}`)}>
      <g ref={at(`tone-${side}`)} transform={`scale(${side === "a" ? 1 : -1} 1)`} strokeWidth={11} strokeLinecap="round" stroke="currentColor">
        {FINGERS.map((g, i) => <line key={i} ref={at(`finger-${side}${i}`)} x1={g.x} y1={-14} x2={g.x} y2={-15} />)}
        <path ref={at(`thumb-${side}`)} d="M9 -6L15 -13" />
        <circle cx={0} cy={-11} r={15.5} fill="currentColor" stroke="none" />
      </g>
    </g>
  );
}

/** The flat version of him: one SVG, posed by writing a handful of attributes a frame. */
export function Flat({ ref, className, title = "" }: { ref?: Ref<Puppet>; className?: string; title?: string }) {
  const parts = useRef<Record<string, SVGElement | null>>({}), svg = useRef<SVGSVGElement>(null);
  const at = (k: string) => (el: SVGElement | null) => { parts.current[k] = el; };
  // Two of him on one page must not share eyelids.
  const id = useId().replace(/\W/g, "");

  useImperativeHandle(ref, () => ({
    apply(r: Rig) {
      svg.current?.removeAttribute("opacity"); // Until his first pose he has no arms to speak of.
      const p = parts.current, set = (k: string, a: Record<string, string | number>) => { const el = p[k]; if (el) for (const [n, v] of Object.entries(a)) el.setAttribute(n, String(v)); };
      const hip = HIP - 22 * r.squash, wide = 1 + 0.12 * r.squash - 0.012 * r.breath, tall = 1 - 0.13 * r.squash + 0.012 * r.breath;
      // Legs: feet stay where they are planted, knees give outwards.
      for (const side of [-1, 1] as const) {
        const foot = { x: 24 * side, y: -33 }, top = { x: r.x * 0.9 + 21 * side, y: -hip - 8 }, m = mid(foot, top), bend = (HIP - hip) * 1.1;
        set(`leg${side}`, { d: `M${f(top.x)} ${f(top.y)}Q${f(m.x + side * bend)} ${f(m.y)} ${f(foot.x)} ${f(foot.y)}` });
      }
      set("all", { transform: `translate(0 ${f(-r.y)})` });
      set("shadow", { transform: `translate(${f(r.x * 0.5)} 0) scale(${f(Math.max(0.55, 1 - r.y * 0.012))} 1)` });
      set("body", { transform: `translate(${f(r.x)} ${f(-hip)}) rotate(${f(r.lean)}) scale(${f(wide)} ${f(tall)})` });
      const turn = r.twist * 0.5 + r.yaw * 0.1, up = r.shrug * 0.7 + r.breath * 1.4;
      set("bag", { transform: `translate(${f(-turn * 1.1)} ${f(-up * 0.5)})` });
      set("chest", { transform: `translate(${f(turn)} ${f(-up * 0.35)})` });

      for (const s of ["a", "b"] as const) {
        const arm = armAt(r, s, up * 0.8);
        set(`sleeve-${s}`, { d: arm.sleeve });
        set(`under-${s}`, { d: arm.sleeve });
        set(`cuff-${s}`, { d: arm.cuff });
        set(`hand-${s}`, { transform: `translate(${f(arm.wrist.x)} ${f(arm.wrist.y)}) rotate(${f(arm.turn + (s === "a" ? r.aTurn : r.bTurn))})` });
        const open = Math.min(1.15, Math.max(0, s === "a" ? r.aSpread : r.bSpread)), point = Math.min(1.15, Math.max(0, s === "a" ? r.aPoint : r.bPoint));
        FINGERS.forEach((g, i) => {
          const first = i === 1 ? point : 0, reach = g.l * open + 26 * first, a = (g.a * open * Math.PI) / 180;
          set(`finger-${s}${i}`, { x1: f(g.x), x2: f(g.x + Math.sin(a) * reach), y2: f(-14.5 - Math.cos(a) * reach) });
        });
        // Skin on skin would vanish, so a hand held to his face is a shade darker.
        const [hx, hy, hz] = s === "a" ? [r.ax, r.ay, r.az] : [r.bx, r.by, r.bz], near = hz > 42 && hy > 182 && Math.abs(hx) < 92;
        set(`tone-${s}`, { color: near ? C.skinMid : C.skin });
        set(`thumb-${s}`, { d: `M9 -6L${f(14 + 8 * open)} ${f(-11 - 4 * open)}` });
      }

      // The head turns by sliding what is on it: the face furthest, the hair less, the ears the other way.
      const fx = r.yaw * 0.85, fy = -r.nod * 0.8;
      set("head", { transform: `translate(${f(turn * 0.5)} ${f(HIP - NECK - up)}) rotate(${f(r.tilt)})` });
      set("face", { transform: `translate(${f(fx)} ${f(fy)})` });
      set("nose", { transform: `translate(${f(fx * 1.5)} ${f(fy * 1.35)})` });
      set("glasses", { transform: `translate(${f(fx * 1.08)} ${f(fy * 1.05 + r.slip)})` });
      set("fringe", { transform: `translate(${f(fx * 0.55)} ${f(fy * 0.5)})` });
      set("mop", { transform: `translate(${f(fx * 0.18)} ${f(fy * 0.2)})` });
      set("backHair", { transform: `translate(${f(-fx * 0.3)} ${f(-fy * 0.3)})` });
      set("ears", { transform: `translate(${f(-fx * 0.36)} ${f(-fy * 0.5)})` });
      set("pencil", { transform: `translate(${f(fx * 0.1)} 0) rotate(${f(-r.tuft * 0.16)} 78 ${NECK - 350})` });
      const k = curl(r);
      set("curl", { d: through(k.points.map(([x, y]) => [x, -y])) });
      set("dot", { r: f(k.dot) });
      set("tuft", { transform: `translate(${f(4 + fx * 0.25)} ${f(NECK - 421 + fy * 0.3)}) rotate(${f(r.tuft)})` });

      for (const s of ["A", "B"] as const) {
        const eye = eyeShape(s === "A" ? r.lidA : r.lidB, r.joy), gap = eye.top + eye.bottom, shut = Math.min(1, Math.max(0, 1 - (gap - 2) / 7));
        set(`open${s}`, { d: eye.open });
        set(`white${s}`, { d: eye.open });
        set(`lash${s}`, { d: eye.lash, opacity: f(shut) });
        set(`pupil${s}`, { transform: `translate(${f(r.lookX * 11.5)} ${f(-r.lookY * 11)}) scale(${f(r.pupil)})` });
        const brow = s === "A" ? r.browA : r.browB, slant = s === "A" ? r.slantA : r.slantB;
        set(`brow${s}`, { transform: `translate(${s === "A" ? -EYE.apart : EYE.apart} ${f(NECK - 311 - brow * 0.75)}) rotate(${f(slant)})` });
      }
      const m = mouthShape(r);
      set("hole", { d: m.hole ?? "M0 0", opacity: m.hole ? 1 : 0 });
      set("holeClip", { d: m.hole ?? "M0 0" });
      set("lips", { d: m.line, opacity: m.hole ? 0 : 1 });
      set("teeth", { d: m.teeth || "M0 0" });
      set("tongue", { cy: f(m.tongue.y), rx: f(m.tongue.rx), ry: f(m.tongue.ry) });
      set("cheeks", { opacity: f(Math.min(1, Math.max(0, r.blush * 1.1))) });
      set("sign", { opacity: r.sign ? f(r.mark) : 0, transform: `translate(66 ${f(-428 - r.y - 8 * r.mark)}) rotate(${f(r.tuft * 1.4 + 12 * (1 - r.mark))}) scale(${f(0.4 + 0.6 * r.mark)})` });
    },
  }), []);

  const Y = (v: number) => NECK - v; // Height above the ground to a place in the head's own space.
  const B = (v: number) => HIP - v; // And in the body's.
  const torso = mirrored(TORSO, B);
  const skull = mirrored(SKULL, Y);
  const balls = (list: readonly (readonly [number, number, number])[]) => list.map(([x, y, r], i) => <circle key={i} cx={x} cy={Y(y)} r={r} />);
  return (
    <svg ref={svg} opacity={0} viewBox="-172 -520 344 538" className={className} role={title ? "img" : undefined} aria-label={title || undefined} aria-hidden={title ? undefined : true}>
      <defs>
        <clipPath id={`${id}-eA`}><path ref={at("openA")} /></clipPath>
        <clipPath id={`${id}-eB`}><path ref={at("openB")} /></clipPath>
        <clipPath id={`${id}-lens`}><circle r={EYE.rx} /></clipPath>
        <clipPath id={`${id}-m`}><path ref={at("holeClip")} /></clipPath>
        <clipPath id={`${id}-torso`}><path d={torso} /></clipPath>
        <clipPath id={`${id}-skull`}><path d={skull} /></clipPath>
      </defs>

      <ellipse ref={at("shadow")} cx={0} cy={0} rx={74} ry={9} fill="#0d1130" fillOpacity={0.13} />
      <g ref={at("all")}>
        {/* Legs, odd socks, and one lace he hasn't noticed. */}
        {([-1, 1] as const).map((s) => (
          <g key={s}>
            <path d={`M${24 * s} -40V-14`} stroke={s < 0 ? C.sockA : C.sockB} strokeWidth={21} />
            <path ref={at(`leg${s}`)} stroke={C.trouser} strokeWidth={27} fill="none" />
            <path d={`M${s < 0 ? -50 : 10} 0C${s < 0 ? -52 : 8} ${s < 0 ? -14 : -16} ${s < 0 ? -40 : 14} -21 ${24 * s} -21C${s < 0 ? -14 : 40} -21 ${s < 0 ? -8 : 52} ${s < 0 ? -16 : -14} ${s < 0 ? -10 : 50} 0Z`} fill={C.shoe} />
            <path d={`M${s < 0 ? -50 : 10} 0C${s < 0 ? -51 : 9} -4 ${s < 0 ? -50 : 10} -7 ${s < 0 ? -49.5 : 9.5} -7H${s < 0 ? -9.5 : 49.5}C${s < 0 ? -9 : 50.5} -7 ${s < 0 ? -9 : 51} -4 ${s < 0 ? -10 : 50} 0Z`} fill={C.sole} />
          </g>
        ))}
        <path d="M27 -17C42 -23 47 -9 38 -5C48 -2 58 4 69 -1" stroke={C.sole} strokeWidth={4.5} fill="none" strokeLinecap="round" />

        <g ref={at("body")}>
          <g ref={at("bag")}><rect x={-84} y={B(186)} width={168} height={94} rx={28} fill={C.bagDark} /></g>
          <path d={torso} fill={C.top} />
          <g clipPath={`url(#${id}-torso)`}>
            <ellipse cx={0} cy={B(193)} rx={64} ry={19} fill={C.topDark} />
            <rect x={-80} y={B(87)} width={160} height={16} fill={C.topDark} />
            <g ref={at("chest")}>{([-1, 1] as const).map((s) => <path key={s} d={`M${40 * s} ${B(200)}C${45 * s} ${B(172)} ${50 * s} ${B(140)} ${76 * s} ${B(104)}`} stroke={C.bag} strokeWidth={15} fill="none" />)}</g>
          </g>

          <g ref={at("head")}>
            <g ref={at("backHair")} fill={C.hairDark}>{balls(CURLS.back)}</g>
            <g ref={at("ears")}>{([-1, 1] as const).map((s) => <g key={s}><circle cx={97 * s} cy={Y(258)} r={17} fill={C.skin} /><circle cx={99 * s} cy={Y(258)} r={8} fill={C.skinDark} /></g>)}</g>
            <path d={skull} fill={C.skin} />
            <g clipPath={`url(#${id}-skull)`}><g ref={at("face")}>
              <g ref={at("cheeks")} fill={C.cheek}><ellipse cx={-66} cy={Y(223)} rx={14} ry={11} /><ellipse cx={66} cy={Y(223)} rx={14} ry={11} /></g>
              <g transform={`translate(0 ${Y(MOUTH_Y)})`}>
                <path ref={at("hole")} fill={C.mouth} />
                <g clipPath={`url(#${id}-m)`}><ellipse ref={at("tongue")} cx={0} fill={C.tongue} /><path ref={at("teeth")} fill="#fff" /></g>
                <path ref={at("lips")} fill="none" stroke={C.ink} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
              </g>
            </g></g>
            <g ref={at("nose")}><ellipse cx={0} cy={Y(240)} rx={9.5} ry={7.5} fill={C.skinDark} /></g>

            {/* The glasses are his eyes: white to the rim, with lids that come down inside them. */}
            <g ref={at("glasses")}>
              <path d={`M-70 ${Y(271)}L-98 ${Y(276)}M70 ${Y(271)}L98 ${Y(276)}`} stroke={C.frame} strokeWidth={8} strokeLinecap="round" />
              {(["A", "B"] as const).map((s) => (
                <g key={s} transform={`translate(${s === "A" ? -EYE.apart : EYE.apart} ${Y(EYE.y)})`}>
                  <circle r={EYE.rx + 1} fill={C.skinDark} />
                  <g clipPath={`url(#${id}-lens)`}>
                    <path ref={at(`white${s}`)} fill="#fff" />
                    <g clipPath={`url(#${id}-e${s})`}><g ref={at(`pupil${s}`)}><ellipse rx={13.5} ry={15.5} fill={C.ink} /><circle cx={4.5} cy={-5.5} r={4.8} fill="#fff" /></g></g>
                    <path ref={at(`lash${s}`)} fill="none" stroke={C.ink} strokeWidth={7} strokeLinecap="round" />
                  </g>
                  <circle r={EYE.rx + 3.5} fill="none" stroke={C.frame} strokeWidth={8.5} />
                </g>
              ))}
              {/* Mended with tape. */}
              <rect x={-8.5} y={Y(275)} width={17} height={14} rx={3} fill="#fff" transform={`rotate(-8 0 ${Y(268)})`} />
            </g>

            <g ref={at("mop")} fill={C.hair}>{balls(CURLS.main)}<rect x={-74} y={Y(384)} width={140} height={44} rx={20} /></g>
            {/* The pencil he has been looking for all morning. */}
            <g ref={at("pencil")}>
              <g transform={`translate(80 ${Y(352)}) rotate(38)`}><rect x={-6} y={-52} width={12} height={62} fill={C.bag} /><rect x={-6} y={-60} width={12} height={9} fill={C.sole} /><path d="M-6 -60v-6a6 6 0 0 1 12 0v6z" fill={C.sockA} /></g>
            </g>
            <g ref={at("fringe")} fill={C.hair}>
              {balls(CURLS.fringe)}
              <g fill="none" stroke={C.hairLine} strokeWidth={5.5} strokeLinecap="round">
                <path d={`M-58 ${Y(368)}A17 17 0 0 1 -30 ${Y(382)}`} /><path d={`M4 ${Y(376)}A20 20 0 0 1 38 ${Y(378)}`} /><path d={`M58 ${Y(352)}A16 16 0 0 1 80 ${Y(338)}`} />
              </g>
              <circle cx={78} cy={Y(345)} r={19} />
            </g>
            <g ref={at("tuft")}><circle ref={at("dot")} cx={0} cy={0} fill={C.hair} /><path ref={at("curl")} fill="none" stroke={C.hair} strokeWidth={15.5} strokeLinecap="round" strokeLinejoin="round" /></g>
            {(["A", "B"] as const).map((s) => <g key={s} ref={at("brow" + s)}><path d="M-13 2.5Q0 -5 13 2.5" stroke={C.hairDark} strokeWidth={8.5} fill="none" strokeLinecap="round" /></g>)}
          </g>

          {(["a", "b"] as const).map((s) => (
            <g key={s} fill="none" strokeLinecap="round">
              <g clipPath={`url(#${id}-torso)`}><path ref={at(`under-${s}`)} transform="translate(0 7)" stroke={C.topDark} strokeWidth={30} /></g>
              <Hand side={s} at={at} />
              <path ref={at(`sleeve-${s}`)} stroke={C.sleeve} strokeWidth={29} />
              <path ref={at(`cuff-${s}`)} stroke={C.topDark} strokeWidth={29} strokeLinecap="butt" />
            </g>
          ))}
        </g>
      </g>
      <g ref={at("sign")} opacity={0}><path d="M0 -25C2 -7 7 -2 25 0C7 2 2 8 0 29C-2 8 -7 2 -25 0C-7 -2 -2 -7 0 -25Z" fill={C.bag} stroke={C.bag} strokeWidth={5} strokeLinejoin="round" /></g>
    </svg>
  );
}
