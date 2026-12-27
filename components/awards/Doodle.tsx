import type { Doodle as Kind } from "@/lib/notebook";

/** Aster's drawings: a few strokes each, in his pen, with one colour rubbed in. */
const DRAWN: Record<Kind, React.ReactNode> = {
  pizza: <><path className="ink-fill" fill="#ffd9a8" d="M60 45 60 11A34 34 0 0 1 60 79Z" /><path d="M60 11c19 0 34 15 34 34S79 79 60 79 26 64 26 45 41 11 60 11M60 12v66M27 45h66M36 22l48 46M84 22 36 68" /><path d="M72 30h.1M78 50h.1M68 62h.1" strokeWidth="6" /></>,
  hill: <><path className="ink-fill" fill="#c9f3e2" d="M12 78 104 24V78Z" /><path d="M8 78h104M12 78 104 24M104 24v54M96 78v-8h8" /><path d="M56 26a5 5 0 1 0 .1 0M56 36l-2 13M54 49l-8 8M54 49l7 1M56 40l9-2M56 40l-8 3" /></>,
  stairs: <><path className="ink-fill" fill="#dfe2ff" d="M12 80V66h20V52h20V38h20V24h20v56Z" /><path d="M8 80h100M12 80V66h20V52h20V38h20V24h20v56" /><path d="M82 8l3 6 6 1-4 4 1 6-6-3-5 3 1-6-5-4 6-1Z" /></>,
  machine: <><path className="ink-fill" fill="#dfe2ff" d="M34 32h52v36H34Z" /><path d="M34 32h52v36H34ZM46 32 38 14h44l-8 18M86 52h18M97 46l7 6-7 6M44 68v9M76 68v9M50 50a6 6 0 1 0 .1 0M70 44v12M64 50h12" /><path d="M54 6v5M62 3v7M70 6v5" /></>,
  plant: <><path className="ink-fill" fill="#c9f3e2" d="M60 44C44 44 36 32 35 21c15 0 25 9 25 23ZM60 34c0-13 9-22 25-23 0 14-9 23-25 23Z" /><path d="M60 62V34M60 44C44 44 36 32 35 21c15 0 25 9 25 23M60 34c0-13 9-22 25-23 0 14-9 23-25 23M42 62h36l-5 20H47Z" /></>,
  plane: <><path className="ink-fill" fill="#dfe2ff" d="M36 40 104 12 76 68 62 50Z" /><path d="M36 40 104 12 76 68 62 50ZM104 12 62 50v20l10-11" /><path d="M12 80c8-2 12-8 19-9M38 69c4-1 7-3 9-6" strokeDasharray="none" /></>,
};
export function Doodle({ kind, className = "" }: { kind: Kind; className?: string }) {
  return <svg viewBox="0 0 120 90" className={`doodle ${className}`} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{DRAWN[kind]}</svg>;
}
