import { constellation, type Point, type Shape } from "@/lib/graph/constellation";
import type { Graph, Mastery } from "@/lib/graph/types";
import { STAR } from "./sky/palette";

type Props = {
  graph: Graph; mastery: Record<string, Mastery>; shape?: Shape; className?: string; label?: string;
  /** Concepts written out by name. */
  name?: string[];
  /** Keep just these: the rest falls away and the view moves in on what is left. Empty shows the whole map, dimmed. */
  only?: Set<string>;
  /** How large the stars and names are drawn, for a map shown small. */
  size?: number;
};

/** Where a name can go around its star, best place first. */
const SPOTS = [{ x: 0, y: 38, anchor: "middle" }, { x: 0, y: -23, anchor: "middle" }, { x: 24, y: 8, anchor: "start" }, { x: -24, y: 8, anchor: "end" }] as const;
/** The first place around a star whose name wouldn't lie on another star. */
function spotFor(p: Point, text: string, others: Point[], size: number) {
  const w = text.length * 12.5;
  const hits = SPOTS.map((s) => {
    const left = s.x - (s.anchor === "middle" ? w / 2 : s.anchor === "end" ? w : 0), box = { x0: p.x + left * size, x1: p.x + (left + w) * size, y0: -p.y + (s.y - 22) * size, y1: -p.y + (s.y + 8) * size };
    return others.filter((o) => o !== p && o.x > box.x0 - 14 * size && o.x < box.x1 + 14 * size && -o.y > box.y0 - 14 * size && -o.y < box.y1 + 14 * size).length;
  });
  return SPOTS[hits.indexOf(Math.min(...hits))];
}

/** A still, drawn version of a map for places a live one would be too much. The same layout and the same star shapes. */
export function MiniMap({ graph, mastery, name = [], shape = "wide", className = "", only, label, size = 1 }: Props) {
  const { points } = constellation(graph, shape), all = Object.values(points);
  if (!all.length) return null;
  const box = (ps: Point[], side: number, top: number, foot: number) => ({ x0: Math.min(...ps.map((p) => p.x)) - side, x1: Math.max(...ps.map((p) => p.x)) + side, y0: Math.min(...ps.map((p) => -p.y)) - top, y1: Math.max(...ps.map((p) => -p.y)) + foot });
  const kept = only?.size ? graph.nodes.filter((n) => only.has(n.id)).map((n) => points[n.id]) : all;
  const whole = box(all, 80, 30, 52), near = box(kept, 90, 60, 60);
  const zoom = Math.min((whole.x1 - whole.x0) / (near.x1 - near.x0), (whole.y1 - whole.y0) / (near.y1 - near.y0), 1.5);
  const middle = (lo: "x0" | "y0", hi: "x1" | "y1") => ((whole[lo] + whole[hi] - zoom * (near[lo] + near[hi])) / 2).toFixed(1);
  const gone = (id: string) => (only?.size && !only.has(id) ? "" : undefined);
  return (
    <svg viewBox={`${whole.x0} ${whole.y0} ${whole.x1 - whole.x0} ${whole.y1 - whole.y0}`} className={className} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <g className={only ? "mini-move" : undefined} data-dim={only && !only.size ? "" : undefined} style={only ? { transform: `translate(${middle("x0", "x1")}px, ${middle("y0", "y1")}px) scale(${zoom.toFixed(3)})` } : undefined}>
        {graph.links.map((l) => {
          const a = points[l.source], b = points[l.target];
          return a && b ? <line key={`${l.source}>${l.target}`} x1={a.x} y1={-a.y} x2={b.x} y2={-b.y} stroke="#8f9be0" strokeOpacity=".55" strokeWidth="2" className="mini-bit" data-gone={gone(l.source) ?? gone(l.target)} /> : null;
        })}
        {graph.nodes.map((n) => {
          const p = points[n.id], s = mastery[n.id] ?? "untested", c = STAR[s], at = name.includes(n.id) ? spotFor(p, n.name, kept, size) : null;
          return (
            <g key={n.id} transform={`translate(${p.x} ${-p.y}) scale(${size})`}><g className="mini-bit" data-gone={gone(n.id)}>
              {s === "gap" ? <circle r="9" fill="#0d1130" stroke={c} strokeWidth="4.5" /> : <circle r={s === "untested" ? 5 : 8} fill={s === "untested" ? "#fff" : c} />}
              {s === "green" && <circle r="14.5" fill="none" stroke={c} strokeWidth="2.6" />}
              {s === "amber" && <path d="M0 -14.5a14.5 14.5 0 0 1 0 29" fill="none" stroke={c} strokeWidth="2.6" />}
              {at && <text x={at.x} y={at.y} textAnchor={at.anchor} fill="#fff" stroke="#0d1130" strokeWidth="7" strokeLinejoin="round" paintOrder="stroke" fontSize="23" fontWeight="600">{n.name}</text>}
            </g></g>
          );
        })}
      </g>
    </svg>
  );
}
