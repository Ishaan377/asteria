import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { appBase, type MapBase } from "@/lib/flow";

export type JourneyStep = "rootcause" | "lesson" | "teachback" | "flaw" | "retest";
const STEPS: { key: JourneyStep; label: string }[] = [
  { key: "rootcause", label: "Find the cause" },
  { key: "lesson", label: "Learn it" },
  { key: "teachback", label: "Explain it" },
  { key: "flaw", label: "Spot the flaw" },
  { key: "retest", label: "Try it again" },
];

/** Where the student is in the loop: five steps, the current one named. Always visible while learning. */
export function JourneySteps({ current, targetName }: { current: JourneyStep; targetName?: string | null }) {
  const at = STEPS.findIndex((s) => s.key === current);
  const label = (s: (typeof STEPS)[number]) => (s.key === "retest" && targetName ? `Back to ${targetName}` : s.label);
  return (
    <nav aria-label="Your progress through this concept" className="w-full max-w-xl">
      <p className="text-sm text-muted">
        Step {at + 1} of {STEPS.length}<span className="md:hidden">: <span className="font-bold text-ink">{label(STEPS[at])}</span></span>
      </p>
      <ol className="mt-2 grid grid-cols-5 gap-1.5">
        {STEPS.map((s, i) => (
          <li key={s.key} aria-current={i === at ? "step" : undefined}>
            <span className={`block h-1.5 rounded-full ${i < at ? "bg-indigo" : i === at ? "bg-indigo journey-now" : "bg-ink/10"}`} aria-hidden />
            <span className={`mt-1.5 hidden md:block text-xs ${i === at ? "text-ink font-bold" : "text-muted"}`}>
              <span className="sr-only">{i < at ? "Done: " : i === at ? "Now: " : "Later: "}</span>
              {label(s)}
            </span>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** The top of every learning screen: which concept, how it stands, and where this step sits in the loop. */
export function LearnHeader({
  mapId,
  mapTitle,
  title,
  status,
  step,
  targetName,
  why,
  base = appBase(mapId),
}: {
  mapId: string;
  mapTitle: string;
  title: string;
  status?: React.ReactNode;
  step: JourneyStep;
  targetName?: string | null;
  /** One line on how this concept leads back to the one they were stuck on. */
  why?: string | null;
  base?: MapBase;
}) {
  return (
    <header className="border-b border-line bg-card learn-x pb-6 pt-3">
      <Link href={base.map} className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted min-h-11 hover:text-ink">
        <ArrowLeft size={16} aria-hidden /> {mapTitle}
      </Link>
      <div className="mt-1 flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
      <div className="min-w-0">
      <h1 className="text-[clamp(32px,4vw,50px)] font-bold leading-none">{title}</h1>
      {(status || why) && (
        <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-ink-2">
          {status && <span className="inline-flex items-center gap-2">{status}</span>}
          {why && <span>{why}</span>}
        </p>
      )}
      </div>
      <JourneySteps current={step} targetName={targetName} />
      </div>
    </header>
  );
}
