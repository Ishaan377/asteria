import { AppShell } from "@/components/shell/AppShell";
import { BackupOffered } from "@/components/ui/BackupChoice";
import { requireUser } from "@/lib/auth";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return (
    <BackupOffered on={Boolean(process.env.OPENROUTER_API_KEY)}>
      <AppShell userName={user.isGuest ? "Guest" : user.displayName} guest={user.isGuest}>{children}</AppShell>
    </BackupOffered>
  );
}
