import { ArrowRight } from "lucide-react";
import { TabLink } from "@/components/shell/tabs";
import { Medal } from "@/components/awards/Medal";
import type { HomeSubject } from "@/components/dashboard/HomeView";
import { AccountPanel } from "./SettingsPanels";
import { medalFor } from "@/lib/medals";

/** Who is signed in, what they have proven, and how to keep it. */
export function AccountView({ name, email, guest, subjects }: { name: string; email: string | null; guest: boolean; subjects: HomeSubject[] }) {
  const mapped = subjects.filter((s) => s.states?.length), proven = mapped.reduce((n, s) => n + s.states!.filter((x) => x === "green").length, 0);
  const held = mapped.filter((s) => medalFor(s.states!.filter((x) => x === "green").length, s.states!.length).tier !== "none");
  return (
    <div className="grid max-w-3xl gap-8 px-4 pb-12 pt-8 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-center gap-5">
        <span className="grid size-20 shrink-0 place-items-center rounded-full bg-dusk font-display text-4xl font-bold text-white" aria-hidden>{(name[0] ?? "A").toUpperCase()}</span>
        <div className="min-w-0">
          <h1 className="text-[clamp(30px,3.4vw,42px)] font-bold [overflow-wrap:anywhere]">{name}</h1>
          <p className="mt-1 text-ink-2 [overflow-wrap:anywhere]">{guest ? "Guest account, on this device only" : email}</p>
        </div>
      </header>
      <section aria-labelledby="proven-h" className="border-y border-line py-6">
        <h2 id="proven-h" className="max-w-[24em] font-display text-xl font-semibold">
          {proven ? `You've proven ${proven} ${proven === 1 ? "concept" : "concepts"} across ${mapped.length} ${mapped.length === 1 ? "subject" : "subjects"}.` : "Nothing proven yet. Your first diagnosis changes that."}
        </h2>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          {held.slice(0, 5).map((s) => <Medal key={s.id} states={s.states!} icon={s.icon} color={s.color} size={56} />)}
          <TabLink href="/app/medals" className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-indigo underline-offset-4 hover:underline">{held.length ? "All your medals" : "See what there is to earn"} <ArrowRight size={16} aria-hidden /></TabLink>
        </div>
      </section>
      <AccountPanel isGuest={guest} name={name} />
    </div>
  );
}
