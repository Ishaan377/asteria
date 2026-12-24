"use client";

import { useActionState, useState, useTransition } from "react";
import { useFormStatus } from "react-dom";
import Link from "next/link";
import { CalendarClock, ChevronDown, LogOut, Trash2 } from "lucide-react";
import { changePassword, deleteAccount, saveName, signOut, upgradeGuest, type AuthState } from "@/app/auth/actions";
import { loadDemoReviews } from "@/app/app/review/actions";
import { useLang } from "@/components/providers/LangProvider";
import { HoldButton } from "@/components/ui/HoldButton";
import { Segmented } from "@/components/ui/Segmented";

function Submit({ children, quiet = false }: { children: React.ReactNode; quiet?: boolean }) {
  const { pending } = useFormStatus();
  return <button className={`btn ${quiet ? "btn-soft" : "btn-primary"} justify-self-start`} disabled={pending} aria-busy={pending}>{pending ? "Saving…" : children}</button>;
}

function Said({ state }: { state: AuthState }) {
  if (state.error) return <p role="alert" className="font-semibold text-bad">{state.error}</p>;
  return state.ok ? <p role="status" className="font-semibold text-good">{state.ok}</p> : null;
}

/** The two things about an account a student may want to change. */
function Details({ name }: { name: string }) {
  const [named, rename] = useActionState<AuthState, FormData>(saveName, {}), [passed, repass] = useActionState<AuthState, FormData>(changePassword, {});
  return (
    <section className="grid max-w-md gap-4" aria-labelledby="you-h">
      <h2 id="you-h" className="text-xl font-bold">Your details</h2>
      <form action={rename} className="grid gap-3">
        <div className="flex items-end gap-2">
          <label className="grid min-w-0 flex-1 gap-1.5 font-semibold">Name<input key={name} className="field font-normal" name="displayName" defaultValue={name} maxLength={40} autoComplete="nickname" required /></label>
          <Submit quiet>Save</Submit>
        </div>
        <Said state={named} />
      </form>
      <details className="group">
        <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 font-semibold text-indigo [&::-webkit-details-marker]:hidden">Change password <ChevronDown size={17} className="transition-transform group-open:rotate-180" aria-hidden /></summary>
        <form action={repass} className="mt-1 grid gap-3">
          <div className="flex items-end gap-2">
            <label className="grid min-w-0 flex-1 gap-1.5 font-semibold">New password<input className="field font-normal" type="password" name="password" autoComplete="new-password" minLength={6} required /></label>
            <Submit quiet>Change</Submit>
          </div>
          <Said state={passed} />
        </form>
      </details>
    </section>
  );
}

/** Keeping, leaving and deleting an account. A guest who leaves can't come back, so for them leaving is deleting. */
export function AccountPanel({ isGuest, name }: { isGuest: boolean; name: string }) {
  const [state, action] = useActionState<AuthState, FormData>(upgradeGuest, {});
  const [failed, setFailed] = useState<string | null>(null), [pending, start] = useTransition();
  const remove = () => start(async () => setFailed((await deleteAccount())?.error ?? null));
  return (
    <div className="grid gap-9">
      {isGuest ? (
        <section className="grid gap-4" aria-labelledby="keep-h">
          <h2 id="keep-h" className="text-xl font-bold">Keep your work</h2>
          <p className="max-w-[38em] text-ink-2">Add an email and password to keep your maps, medals and memory, and to sign in on another device.</p>
          <form action={action} className="grid gap-3 max-w-md">
            <label className="grid gap-1.5 font-semibold">Your name<input className="field font-normal" name="displayName" defaultValue={state.name} autoComplete="nickname" maxLength={40} /></label>
            <label className="grid gap-1.5 font-semibold">Email<input className="field font-normal" type="email" name="email" defaultValue={state.email} autoComplete="email" required /></label>
            <label className="grid gap-1.5 font-semibold">Password<input className="field font-normal" type="password" name="password" autoComplete="new-password" minLength={6} required aria-describedby="keep-hint" /></label>
            <p id="keep-hint" className="-mt-1 text-sm text-muted">At least 6 characters. There&apos;s no reset by email yet, so pick one you&apos;ll remember.</p>
            {state.error && <p role="alert" className="text-bad font-semibold">{state.error}</p>}
            <Submit>Keep my work</Submit>
          </form>
        </section>
      ) : (
        <>
          {state.ok && <p role="status" className="rounded-xl bg-m-green/15 px-4 py-3 font-semibold text-good">{state.ok}</p>}
          <Details name={name} />
          <section className="grid gap-3 border-t border-line pt-7" aria-labelledby="out-h">
            <h2 id="out-h" className="text-xl font-bold">Signing out</h2>
            <p className="text-ink-2">Your work stays saved to this account.</p>
            <form action={signOut}><button className="btn btn-soft btn-sm"><LogOut size={16} aria-hidden /> Sign out</button></form>
          </section>
        </>
      )}
      <section className="grid gap-3 border-t border-line pt-7" aria-labelledby="del-h">
        <h2 id="del-h" className="text-xl font-bold">{isGuest ? "Leaving" : "Deleting your account"}</h2>
        <p className="max-w-[38em] text-ink-2">{isGuest ? "A guest can't sign back in, so leaving removes your subjects, maps and medals for good. Add an email first if you want to keep them." : "This removes your subjects, notes, maps, medals and memory for good. Nobody can bring them back."} <Link href="/privacy" className="font-semibold underline underline-offset-2">What we keep</Link></p>
        {failed && <p role="alert" className="font-semibold text-bad">{failed}</p>}
        <HoldButton className="btn btn-soft justify-self-start text-bad" onConfirm={remove} disabled={pending}><Trash2 size={17} aria-hidden /> {pending ? "Deleting…" : isGuest ? "Hold to leave and delete my work" : "Hold to delete my account"}</HoldButton>
      </section>
    </div>
  );
}

export function LanguagePanel() {
  const { lang, setLang } = useLang();
  return (
    <section className="card flex flex-wrap items-center justify-between gap-x-5 gap-y-4 p-6" aria-labelledby="lang-h">
      <div className="min-w-0 flex-[1_1_260px]">
        <h2 id="lang-h" className="text-xl font-bold">Language</h2>
        <p className="mt-1 text-sm text-muted">Changes menus and speech input. AI answers follow the language of your notes.</p>
      </div>
      <Segmented label="Language" options={[{ value: "en", label: "English" }, { value: "hi", label: "हिन्दी" }]} value={lang} onChange={setLang} className="pick" itemClass="pick-item" activeClass="pick-on" indicatorClass="pick-ind" />
    </section>
  );
}

export function DemoPanel() {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <section className="card p-6 grid gap-3 border-2 border-dashed border-line" aria-labelledby="demo-h">
      <h2 id="demo-h" className="text-xl font-bold flex items-center gap-2"><CalendarClock size={20} aria-hidden /> Demo tools</h2>
      <p className="text-muted">For demos only. Quick checks normally appear 1, 3, 7 and 14 days after you master a concept. This makes up to 3 of your understood concepts due right now.</p>
      <button className="btn btn-soft justify-self-start" disabled={pending} onClick={() => start(async () => {
        const { count } = await loadDemoReviews();
        setMsg(count ? `${count} demo ${count === 1 ? "check is" : "checks are"} now due on Home.` : "Master a concept first (pass Find the Flaw or Teach-Back), then try again.");
      })}>{pending ? "Loading…" : "Load demo reviews"}</button>
      {msg && <p role="status" className="font-semibold">{msg}</p>}
    </section>
  );
}
