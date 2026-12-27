"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { STEP_LABEL, stepHref, type FlowStep } from "@/lib/flow";
import { useStudy } from "@/components/travel/StudyProvider";
import { TravelLink } from "@/components/travel/TravelLink";

/** The single "what now" button at the end of every learning feature. */
export function NextStepBar({ mapId, step, nodeName, target, note }: { mapId: string; step: FlowStep; nodeName: string; target?: string | null; note?: string }) {
  const study = useStudy();
  const href = stepHref(mapId, step, target, study?.base);
  const go = <>Go <ArrowRight size={18} aria-hidden /></>;
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-card text-ink ring-1 ring-ink/10 p-4 sm:p-5">
      <div className="flex-1 min-w-52">
        <p className="font-display text-xl font-bold">
          {STEP_LABEL[step.feature]}: <span className="text-indigo">{nodeName}</span>
        </p>
        {note && <p className="text-sm text-muted mt-0.5">{note}</p>}
      </div>
      {step.feature === "review-scheduled"
        ? <Link href={href} data-guide="go" className="btn btn-primary">{go}</Link>
        : <TravelLink href={href} to={step.nodeId} why={STEP_LABEL[step.feature]} data-guide="go" className="btn btn-primary">{go}</TravelLink>}
    </div>
  );
}
