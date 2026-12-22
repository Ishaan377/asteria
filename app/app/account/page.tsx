import type { Metadata } from "next";
import { AccountView } from "@/components/settings/AccountView";
import { requireUser } from "@/lib/auth";
import { loadSubjects } from "@/lib/db/subjects";

export const metadata: Metadata = { title: "Account" };

export default async function AccountPage() {
  const user = await requireUser("/app/account");
  return <AccountView name={user.isGuest ? "Guest" : user.displayName} email={user.email} guest={user.isGuest} subjects={await loadSubjects()} />;
}
