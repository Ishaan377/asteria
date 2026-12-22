"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useLang } from "@/components/providers/LangProvider";

/** In place of the sign-in form when this copy has no database, such as the local preview. A form here could only fail. */
export function AccountsOff() {
  const { t } = useLang();
  return (
    <div className="mx-auto w-full max-w-md lg:mx-0">
      <h1 className="text-[clamp(32px,4vw,44px)] font-bold">{t("Accounts are off here", "यहां खाते बंद हैं")}</h1>
      <p className="mt-3 text-lg text-ink-2">{t("This copy of Asteria is running without a database, so there is nothing to sign in to. The sample needs no account, and it runs the whole loop.", "Asteria की यह कॉपी बिना डेटाबेस के चल रही है, इसलिए साइन इन नहीं हो सकता। सैंपल के लिए खाता नहीं चाहिए, और उसमें सब कुछ चलता है।")}</p>
      <Link href="/try" className="btn btn-primary mt-7">{t("Open the sample", "सैंपल खोलें")} <ArrowRight size={18} aria-hidden /></Link>
      <p className="mt-8 text-sm text-muted">{t("Setting this up yourself? The README lists the two Supabase values that turn accounts on.", "खुद सेट कर रहे हैं? खाते चालू करने के लिए Supabase के दो मान README में दिए हैं।")}</p>
    </div>
  );
}
