import type { Metadata } from "next";
import { SampleTest } from "@/components/try/SampleTest";

export const metadata: Metadata = { title: "Make a test map" };

export default function TryTest() {
  return <SampleTest />;
}
