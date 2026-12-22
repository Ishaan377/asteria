import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Wordmark } from "@/components/brand/Logo";
import { MiniMap } from "@/components/map/MiniMap";
import { demoGraph, demoMastery } from "@/lib/demo/calculus";
import { AccountsOff } from "@/components/auth/AccountsOff";
import { LoginForm } from "@/components/auth/LoginForm";
import { accountsOn } from "@/lib/supabase/env";
import { getSessionUser } from "@/lib/auth";
import { safeNext } from "@/lib/safe-next";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string; mode?: string }> }) {
  const sp = await searchParams;
  const next = safeNext(sp.next);
  // Already signed in: nothing to do here. A guest may be on the way to an account they had before, so they can stay.
  const user = accountsOn() ? await getSessionUser() : null;
  if (user && !user.isGuest) redirect(next);
  return (
    <main id="main" className="min-h-svh grid lg:grid-cols-[1.05fr_1fr] bg-paper">
      <section className="on-night relative isolate hidden flex-col justify-between overflow-clip bg-night p-12 lg:flex [--logo-root:#63e6be]">
        <Link href="/" aria-label="Asteria home" className="inline-flex min-h-11 w-fit items-center"><Wordmark /></Link>
        <MiniMap graph={demoGraph} mastery={demoMastery} shape="square" className="mx-auto max-h-[46svh] w-full max-w-[560px]" />
        <div className="max-w-lg">
          <p className="font-display text-[clamp(32px,3.2vw,46px)] font-bold leading-[1.02] tracking-[-0.035em]">Stuck on one topic? The gap is usually underneath it.</p>
          <p className="mt-4 text-lg text-[#c9cff5]">Your notes become a map of what depends on what, and it remembers what you&apos;ve proven.</p>
        </div>
      </section>
      <section className="flex flex-col justify-center px-5 py-10 sm:px-12">
        <div className="lg:hidden mb-8">
          <Link href="/" aria-label="Asteria home" className="text-ink inline-flex items-center min-h-11">
            <Wordmark />
          </Link>
        </div>
        {accountsOn() ? <LoginForm next={next} initialError={sp.error} initialMode={sp.mode === "signup" ? "signup" : "signin"} /> : <AccountsOff />}
      </section>
    </main>
  );
}
