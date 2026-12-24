import type { Metadata } from "next";
import { PageHeader } from "@/components/shell/AppShell";
import { AccessibilityPanel } from "@/components/settings/AccessibilityPanel";
import { LookPanel } from "@/components/settings/LookPanel";

export const metadata: Metadata = { title: "Settings (sample)" };

/** The same settings as the app: they are kept on this device either way. */
export default function Page() {
  return (
    <>
      <PageHeader title="Settings" />
      <div className="grid max-w-3xl gap-5 px-4 pb-6 sm:px-6 lg:px-8">
        <LookPanel />
        <AccessibilityPanel />
        <p className="px-6 text-sm text-muted">Saved on this device.</p>
      </div>
    </>
  );
}
