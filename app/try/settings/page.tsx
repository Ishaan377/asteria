import type { Metadata } from "next";
import { PageHeader } from "@/components/shell/AppShell";
import { AccessibilityPanel } from "@/components/settings/AccessibilityPanel";

export const metadata: Metadata = { title: "Settings (sample)" };

/** The same reading, motion and sound settings as the app: they are kept on this device either way. */
export default function Page() {
  return (
    <>
      <PageHeader title="Settings" />
      <div className="max-w-3xl px-4 pb-6 sm:px-6 lg:px-8"><AccessibilityPanel /></div>
    </>
  );
}
