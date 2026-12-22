import { SampleProvider } from "@/components/try/SampleProvider";
import { TryShell } from "@/components/try/TryShell";

/** The public sample: the real screens on a fixed map, with no account and nothing sent anywhere. */
export default function TryLayout({ children }: { children: React.ReactNode }) {
  return <SampleProvider><TryShell>{children}</TryShell></SampleProvider>;
}
