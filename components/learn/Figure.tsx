import { useId } from "react";
import { Frac } from "@/components/ui/Frac";
import { gcd, type Bar, type Figure as Fig, type Point2 } from "@/lib/maths";

const minus = (n: number) => String(Math.round(n * 100) / 100).replace("-", "−");
/** A slope written the way a student would: whole when it is, a fraction in lowest terms when it isn't. */
export function Slope({ rise, run }: { rise: number; run: number }) {
  if (!Number.isInteger(rise) || !Number.isInteger(run)) return minus(rise / run);
  const k = gcd(Math.abs(rise), Math.abs(run)) || 1, n = rise / k, d = run / k;
  return d === 1 ? minus(n) : <>{n < 0 && "−"}<Frac n={Math.abs(n)} d={d} /></>;
}

export type Frame = { x0: number; x1: number; y0: number; y1: number };
export const U = 26;
/** Squared paper around two points, with a square to spare on every side. */
export const frameOf = (a: Point2, b: Point2, spare = 1): Frame => ({ x0: Math.min(a.x, b.x) - spare, x1: Math.max(a.x, b.x) + spare, y0: Math.min(a.y, b.y) - spare, y1: Math.max(a.y, b.y) + spare });

/** Two points, the line through them, and the rise and run that make its slope. */
export function LineDrawing({ a, b, frame, pick = null, children, svg, label, tall = 330 }: { a: Point2; b: Point2; frame: Frame; pick?: number | null; /** The most height it may take on screen. */ tall?: number; children?: React.ReactNode; svg?: React.Ref<SVGSVGElement>; label?: string }) {
  const id = useId(), w = (frame.x1 - frame.x0) * U, h = (frame.y1 - frame.y0) * U;
  const X = (x: number) => (x - frame.x0) * U, Y = (y: number) => (frame.y1 - y) * U;
  const slope = (b.y - a.y) / (b.x - a.x);
  const through = (k: number) => `M${X(frame.x0)} ${Y(a.y + k * (frame.x0 - a.x))}L${X(frame.x1)} ${Y(a.y + k * (frame.x1 - a.x))}`;
  const up = b.y >= a.y, height = `${Math.abs(b.y - a.y)} ${up ? "up" : "down"}`, tight = w - X(b.x) < height.length * 8 + 14;
  // Under a short run the words would touch the line, so they start just past the first point.
  const across = `${minus(b.x - a.x)} across`, middle = Math.max((X(a.x) + X(b.x)) / 2, X(a.x) + across.length * 4.2 + 12);
  return (
    <svg ref={svg} viewBox={`-3 -3 ${w + 6} ${h + 6}`} className="line-drawing" style={{ maxWidth: w * Math.min(1.35, tall / h) }} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <defs>
        <pattern id={`${id}g`} width={U} height={U} patternUnits="userSpaceOnUse"><path d={`M${U} 0H0V${U}`} fill="none" stroke="currentColor" strokeOpacity=".16" /></pattern>
        <clipPath id={`${id}c`}><rect width={w} height={h} rx="10" /></clipPath>
      </defs>
      <rect width={w} height={h} rx="10" fill={`url(#${id}g)`} stroke="currentColor" strokeOpacity=".22" />
      <g clipPath={`url(#${id}c)`}>
        {pick !== null && <path d={through(pick)} className="ln-pick" />}
        <path d={through(slope)} className="ln" />
      </g>
      <path d={`M${X(a.x)} ${Y(a.y)}H${X(b.x)}V${Y(b.y)}`} className="ln-legs" />
      {children ?? [a, b].map((p, i) => <circle key={i} cx={X(p.x)} cy={Y(p.y)} r="6" className="ln-dot" />)}
      <text x={middle} y={Y(a.y) + (up ? 19 : -9)} textAnchor="middle" className="ln-text">{across}</text>
      {b.y !== a.y && <text x={X(b.x) + (tight ? -9 : 9)} y={(Y(a.y) + Y(b.y)) / 2 + 5} textAnchor={tight ? "end" : "start"} className="ln-text">{height}</text>}
    </svg>
  );
}

/** A fraction as a length: each whole is one bar, cut into its pieces. */
export function BarDrawing({ n, d, tone = "indigo" }: Bar & { tone?: "indigo" | "good" | "bad" }) {
  const wholes = Math.max(1, Math.ceil(n / d));
  return (
    <span className="bars" aria-hidden>
      {Array.from({ length: wholes }, (_, w) => (
        <span key={w} className={`bar bar-${tone}`} style={{ "--d": d, "--p": `${Math.min(1, Math.max(0, n / d - w)) * 100}%` } as React.CSSProperties}><span className="bar-fill" /></span>
      ))}
    </span>
  );
}

function BarRow({ f, tone, note }: { f: Bar; tone?: "indigo" | "good" | "bad"; note: string }) {
  return (
    <div className="grid grid-cols-[2rem_minmax(0,1fr)] items-center gap-x-3 gap-y-1">
      <span className="justify-self-center font-semibold"><Frac n={f.n} d={f.d} /></span>
      <span><BarDrawing {...f} tone={tone} /><span className="mt-1 block text-sm text-ink-2">{note}</span></span>
    </div>
  );
}

function sizes(pick: Bar, given: Bar) {
  const p = pick.n / pick.d, g = given.n / given.d;
  return p < g ? "Your answer: a smaller amount" : p > g ? "Your answer: a bigger amount" : pick.d > given.d ? "Your answer: the same amount, but in more pieces, not fewer" : "Your answer";
}

/** Why an answer is right or wrong, drawn from the question's own numbers. Shown only after the answer is in. */
export function AnswerFigure({ figure }: { figure: Fig }) {
  if (figure.kind === "bars")
    return (
      <div className="grid gap-3.5">
        <BarRow f={figure.given} note="The question" />
        {figure.pick && <BarRow f={figure.pick} tone="bad" note={sizes(figure.pick, figure.given)} />}
        <BarRow f={figure.right} tone="good" note={`The same amount, in ${figure.right.d < figure.given.d ? "bigger" : "smaller"} pieces`} />
      </div>
    );
  const { a, b, pick } = figure, rise = b.y - a.y, run = b.x - a.x, slope = rise / run;
  const says = pick === null ? "" : Math.sign(pick) !== Math.sign(slope) ? ` The dashed line is what your answer would look like: it goes the other way.` : ` The dashed line is what your answer would look like: ${Math.abs(pick) > Math.abs(slope) ? "too steep" : "too flat"}.`;
  const frame = frameOf(a, b);
  const text = `${rise < 0 ? "Down" : "Up"} ${Math.abs(rise)} while it goes ${run} across.`;
  return (
    <div>
      <LineDrawing a={a} b={b} frame={{ ...frame, x1: frame.x1 + 1 }} tall={260} pick={pick} label={`A line from (${minus(a.x)}, ${minus(a.y)}) to (${minus(b.x)}, ${minus(b.y)}). ${text}`} />
      <p className="mt-2 text-sm text-ink-2">{text}{says}</p>
    </div>
  );
}
