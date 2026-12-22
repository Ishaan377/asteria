import { useId } from "react";

const METAL = { 1: ["#f3c7a1", "#c47e4b", "#8f5229"], 2: ["#ffffff", "#bcc5dc", "#8993b3"], 3: ["#fff3bf", "#f0bd45", "#b97f1c"] } as const;
const CUP = "M30 14H70V37C70 52 61.5 61 50 61S30 52 30 37Z";

/** One cup for the whole shelf of subjects. An outline until the first subject is gold, then bronze, silver and gold. */
export function Trophy({ level, size = 96, night = false, className = "" }: { level: 0 | 1 | 2 | 3; size?: number; /** Standing on a dark surface. */ night?: boolean; className?: string }) {
  const id = useId();
  const [a, b, c] = level ? METAL[level] : night ? ["#323a80", "#262d68", "#1d2355"] : ["#eceefb", "#dfe2f5", "#cdd2ee"];
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2=".35">
          <stop offset="0" stopColor={b} /><stop offset=".22" stopColor={a} /><stop offset=".5" stopColor={b} /><stop offset=".78" stopColor={c} /><stop offset="1" stopColor={b} />
        </linearGradient>
      </defs>
      <g fill="none" stroke={level ? b : c} strokeWidth="4.5" strokeLinecap="round">
        <path d="M30 21H18C18 35 23 43 33 45" /><path d="M70 21H82C82 35 77 43 67 45" />
      </g>
      <path d={CUP} fill={`url(#${id})`} />
      <path d="M30 14H70V19H30Z" fill={level || night ? a : "#f6f7fe"} opacity=".9" />
      <path d="M46.5 60H53.500L55 74H45Z" fill={`url(#${id})`} />
      <rect x="35" y="73" width="30" height="6" rx="2" fill={c} />
      <rect x="29" y="79" width="42" height="9" rx="2.5" fill={`url(#${id})`} />
      <path d="M50 24C50.6 31.5 52.5 34 60 34.700C52.5 35.4 50.5 38 50 49C49.5 38 47.5 35.4 40 34.700C47.5 34 49.4 31.5 50 24Z" fill={level ? "#fff" : night ? "#525bb0" : "#fff"} opacity={level ? 0.92 : 0.95} />
    </svg>
  );
}
