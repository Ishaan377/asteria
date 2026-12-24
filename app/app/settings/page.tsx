import type { Metadata } from "next";
import { PageHeader } from "@/components/shell/AppShell";
import { AccessibilityPanel } from "@/components/settings/AccessibilityPanel";
import { LookPanel } from "@/components/settings/LookPanel";
import { DemoPanel, LanguagePanel } from "@/components/settings/SettingsPanels";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Settings" };

/** `?demo` adds a shortcut for showing reviews without waiting a day for them. */
export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ demo?: string }> }) {
  await requireUser("/app/settings");
  const { demo } = await searchParams;
  return (
    <>
      <PageHeader title="Settings" />
      <div className="grid max-w-3xl gap-5 px-4 pb-12 sm:px-6 lg:px-8">
        <LookPanel />
        <AccessibilityPanel />
        <LanguagePanel />
        <p className="px-6 text-sm text-muted">Saved on this device.</p>
        {demo !== undefined && <DemoPanel />}
      </div>
    </>
  );
}
