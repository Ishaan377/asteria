"use client";

import { TestPlanner } from "@/components/tests/TestPlanner";
import { demoGraph } from "@/lib/demo/calculus";
import { readSampleTest, saveSampleTest } from "@/lib/demo/scope";
import { TRY_BASE } from "@/lib/flow";
import { useSample } from "./SampleProvider";

/** The test map on the sample course. What's typed stays in this tab. */
export function SampleTest() {
  const { session, ready } = useSample();
  return (
    <div className="mx-auto max-w-[1360px] px-4 pb-6 pt-7 sm:px-6 lg:px-8">
      {ready && (
        <TestPlanner
          mapId="sample" graph={demoGraph} mastery={session.mastery} name="your calculus test" title="Your calculus test" saved={readSampleTest()} base={TRY_BASE} example="Chain rule, optimisation, pages 5 to 8"
          onSave={async (scope) => {
            saveSampleTest(scope);
            return {};
          }}
        />
      )}
    </div>
  );
}
