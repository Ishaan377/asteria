import type { Metadata } from "next";
import { SampleMedals } from "@/components/try/SampleMedals";

export const metadata: Metadata = { title: "Medals (sample)" };

export default function Page() {
  return <SampleMedals />;
}
