import type { Metadata } from "next";
import { SampleAccount } from "@/components/try/SampleAccount";

export const metadata: Metadata = { title: "Account (sample)" };

export default function Page() {
  return <SampleAccount />;
}
