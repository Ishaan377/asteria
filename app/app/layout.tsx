import { AppShell } from "@/components/shell/AppShell";
import { AIHelpers } from "@/components/ui/BackupChoice";
import { aiHelpers } from "@/lib/ai/helpers";
import { requireUser } from "@/lib/auth";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return (
    <AIHelpers {...aiHelpers()}>
      <AppShell userName={user.isGuest ? "Guest" : user.displayName} guest={user.isGuest}>{children}</AppShell>
    </AIHelpers>
  );
}
