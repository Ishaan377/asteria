"use client";

import { useActionState, useState, useTransition } from "react";
import { useFormStatus } from "react-dom";
import Link from "next/link";
import { UserRound } from "lucide-react";
import { continueAsGuest, enterAsGuest, signIn, signUp, type AuthState } from "@/app/auth/actions";
import { useLang } from "@/components/providers/LangProvider";

function Submit({ label, className }: { label: string; className: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending} aria-busy={pending}>
      {pending ? "…" : label}
    </button>
  );
}

/** Asks the auth server for a guest session straight from this browser, so each student has their own allowance. */
async function openGuest(): Promise<{ access_token: string; refresh_token: string } | null> {
  try {
    const r = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/signup`, {
      method: "POST",
      headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "", "content-type": "application/json" },
      body: JSON.stringify({ data: {} }),
      signal: AbortSignal.timeout(8000),
    });
    const session = await r.json();
    return r.ok && session.access_token && session.refresh_token ? session : null;
  } catch {
    return null;
  }
}

export function LoginForm({ next, initialError, initialMode }: { next: string; initialError?: string; initialMode: "signin" | "signup" }) {
  const { t } = useLang();
  const [mode, setMode] = useState<"signin" | "signup">(initialMode);
  const [entering, enter] = useTransition();
  const [inState, inAction] = useActionState<AuthState, FormData>(signIn, {});
  const [upState, upAction] = useActionState<AuthState, FormData>(signUp, {});
  const state = mode === "signin" ? inState : upState;
  const error = state.error ?? initialError;

  return (
    <div className="w-full max-w-md mx-auto lg:mx-0">
      <h1 className="text-[clamp(32px,4vw,44px)] font-bold">
        {mode === "signin" ? t("Sign in", "साइन इन करें") : t("Create your account", "अपना खाता बनाएं")}
      </h1>
      <p className="mt-2 text-muted">
        {mode === "signin"
          ? t("Your maps and medals are where you left them.", "आपके मैप और मेडल वहीं हैं जहां आपने छोड़े थे।")
          : t("Your maps, planner and progress are saved to it.", "आपके मैप, योजना और प्रगति इसमें सहेजे जाएंगे।")}
      </p>

      <form
        action={continueAsGuest}
        className="mt-7"
        onSubmit={(e) => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          enter(async () => {
            const session = await openGuest();
            if (session) await enterAsGuest(session.access_token, session.refresh_token, next);
            else await continueAsGuest(form);
          });
        }}
      >
        <input type="hidden" name="next" value={next} />
        <button type="submit" className="btn btn-soft w-full" disabled={entering} aria-busy={entering}>
          <UserRound size={18} aria-hidden /> {entering ? t("Opening Asteria…", "Asteria खुल रहा है…") : t("Continue as guest", "मेहमान के रूप में जारी रखें")}
        </button>
        <p className="mt-2 text-sm text-muted text-center">{t("No sign-up. You can add an email later to keep your work.", "बिना साइन-अप। बाद में ईमेल जोड़कर काम सहेज सकते हैं।")}</p>
      </form>

      <div className="my-6 flex items-center gap-3 text-sm text-muted" aria-hidden>
        <span className="h-px flex-1 bg-line" /> {t("or", "या")} <span className="h-px flex-1 bg-line" />
      </div>

      <form action={mode === "signin" ? inAction : upAction} className="grid gap-4" noValidate>
        <input type="hidden" name="next" value={next} />
        {mode === "signup" && (
          <label className="grid gap-1.5 font-semibold">
            {t("Your name", "आपका नाम")}
            <input name="displayName" defaultValue={state.name} className="field font-normal" autoComplete="nickname" maxLength={40} />
          </label>
        )}
        <label className="grid gap-1.5 font-semibold">
          {t("Email", "ईमेल")}
          <input name="email" type="email" defaultValue={state.email} required className="field font-normal" autoComplete="email" />
        </label>
        <label className="grid gap-1.5 font-semibold">
          {t("Password", "पासवर्ड")}
          <input
            name="password"
            type="password"
            required
            minLength={6}
            className="field font-normal"
            autoComplete={mode === "signin" ? "current-password" : "new-password"}
            aria-describedby={mode === "signup" ? "password-hint" : undefined}
          />
        </label>
        {mode === "signup" && <p id="password-hint" className="-mt-2 text-sm text-muted">{t("At least 6 characters. There's no reset by email yet, so pick one you'll remember.", "कम से कम 6 अक्षर। अभी ईमेल से रीसेट नहीं होता, इसलिए ऐसा चुनें जो याद रहे।")}</p>}
        {error && (
          <p role="alert" className="rounded-xl bg-m-gap/10 text-bad px-4 py-3 text-sm font-semibold">
            {error}
          </p>
        )}
        {state.ok && (
          <p role="status" className="rounded-xl bg-m-green/15 text-good px-4 py-3 text-sm font-semibold">
            {state.ok}
          </p>
        )}
        <Submit
          className="btn btn-primary w-full mt-1"
          label={mode === "signin" ? t("Sign in", "साइन इन करें") : t("Create account", "खाता बनाएं")}
        />
      </form>

      <p className="mt-3 text-center text-sm text-muted"><Link href="/privacy" className="inline-flex min-h-11 items-center underline underline-offset-4">{t("What we keep, and how to delete it", "हम क्या रखते हैं, और उसे कैसे हटाएं")}</Link><br />{t("Google's AI is for ages 18 and up.", "Google का AI 18 साल और उससे ऊपर के लिए है।")} <Link href="/try" className="inline-flex min-h-11 items-center underline underline-offset-4">{t("Anyone can try the sample", "सैंपल कोई भी आज़मा सकता है")}</Link></p>
      <p className="text-center text-sm">
        {mode === "signin" ? t("New here?", "नए हैं?") : t("Already have an account?", "पहले से खाता है?")}{" "}
        <button type="button" className="font-bold underline underline-offset-4 min-h-11" onClick={() => setMode(mode === "signin" ? "signup" : "signin")}>
          {mode === "signin" ? t("Create an account", "खाता बनाएं") : t("Sign in", "साइन इन करें")}
        </button>
      </p>
    </div>
  );
}
