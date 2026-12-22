"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLayoutEffect, useRef } from "react";
import { Ellipsis, X, type LucideIcon } from "lucide-react";
import { LogoMark, Wordmark } from "@/components/brand/Logo";
import { useLang } from "@/components/providers/LangProvider";
import { StarRows } from "./StarRows";
import { TabLink, TabsProvider } from "./tabs";

export type NavItem = { href: string; label: string; icon: LucideIcon; /** Only this exact page counts as being here. */ exact?: boolean };
export type Account = { href: string; name: string; line: string };

const here = (path: string, i: NavItem) => (i.exact ? path === i.href : path === i.href || path.startsWith(`${i.href}/`));
/** In the middle of a lesson or a question, the menu steps back to icons. */
const FOCUS = /\/(rootcause|lesson|teachback|flaw)$/;

/**
 * The one frame around every working screen, signed in or trying the sample: a sidebar on a laptop, a dock and a
 * short sheet on a phone. The account always sits at the foot of it.
 */
export function Frame({ home, main, more, action, account, extra, children }: {
  /** Where the logo goes: the dashboard once signed in, the front page from the sample. */ home: string; /** At most five: these are the phone dock too. The first is where this section starts. */ main: NavItem[]; more: NavItem[]; action?: NavItem; account: Account;
  /** Small controls beside the account, such as language. */ extra?: React.ReactNode; children: React.ReactNode;
}) {
  const path = usePathname(), { t } = useLang();
  const sheet = useRef<HTMLDialogElement>(null);
  const slim = FOCUS.test(path);
  const row = "flex min-h-11 items-center gap-3 rounded-xl px-3 font-semibold transition-colors";
  const word = slim ? "sr-only" : "min-w-0 truncate";
  const initial = (account.name.trim()[0] ?? "A").toUpperCase();
  const start = main[0].href, inside = action?.href.startsWith(start);
  // Signed in, Home is a dashboard: a page of its own under the others. In the sample it is one more view of the same course.
  const tabs = { hrefs: [...main, ...more, account, ...(action && inside ? [action] : [])].map((i) => i.href), dashboard: home === start ? start : null };
  const Logo = home === start ? TabLink : Link, Action = inside ? TabLink : Link;
  const homeName = home === start ? "Asteria home" : t("Asteria, back to the front page", "Asteria, पहले पेज पर वापस");

  return (
    <TabsProvider value={tabs}>
    <div className={`min-h-svh lg:grid ${slim ? "lg:grid-cols-[76px_minmax(0,1fr)]" : "lg:grid-cols-[244px_minmax(0,1fr)]"}`} style={{ "--side": slim ? "76px" : "244px" } as React.CSSProperties}>
      <aside className="on-night side sticky top-0 isolate hidden h-svh flex-col gap-6 overflow-y-auto px-4 py-5 lg:flex [--logo-root:#63e6be]" aria-label={t("Sidebar", "साइडबार")}>
        <StarRows />
        <Logo href={home} className={`inline-flex min-h-11 items-center ${slim ? "justify-center" : "px-2"}`} aria-label={homeName}>{slim ? <LogoMark size={32} /> : <Wordmark />}</Logo>
        <Glide path={path}>
          {main.map((i) => (
            <TabLink key={i.href} href={i.href} aria-current={here(path, i) ? "page" : undefined} title={slim ? i.label : undefined} className={`${row} ${slim ? "justify-center px-0" : ""} text-[#b9c0ee] hover:text-white aria-[current=page]:text-white`}>
              <i.icon size={20} strokeWidth={1.9} className="shrink-0" aria-hidden /> <span className={word}>{i.label}</span>
            </TabLink>
          ))}
        </Glide>
        {action && (
          <Action href={action.href} title={slim ? action.label : undefined} className={`btn btn-ghost btn-sm ${slim ? "px-0" : ""}`}><action.icon size={18} aria-hidden /> <span className={word}>{action.label}</span></Action>
        )}
        <div className="mt-auto grid gap-3">
          <nav aria-label={t("More", "और")}>
            {more.map((i) => (
              <TabLink key={i.href} href={i.href} aria-current={here(path, i) ? "page" : undefined} title={slim ? i.label : undefined} className={`${row} ${slim ? "justify-center px-0" : ""} text-[.95rem] text-[#b9c0ee] hover:text-white aria-[current=page]:text-white`}>
                <i.icon size={19} strokeWidth={1.9} className="shrink-0" aria-hidden /> <span className={word}>{i.label}</span>
              </TabLink>
            ))}
          </nav>
          <div className={`flex items-center gap-2 border-t border-white/12 pt-3 ${slim ? "justify-center" : ""}`}>
            <TabLink href={account.href} aria-current={path === account.href ? "page" : undefined} title={slim ? account.name : undefined} className={`group flex min-h-13 min-w-0 flex-1 items-center gap-3 rounded-xl py-1.5 ${slim ? "justify-center" : "px-2"}`}>
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#c3c8ff] font-display font-bold text-night" aria-hidden>{initial}</span>
              <span className={slim ? "sr-only" : "min-w-0"}>
                <span className="block truncate font-semibold leading-tight text-white">{account.name}</span>
                <span className="block truncate text-[.8rem] font-medium text-[#b9c0ee]">{account.line}</span>
              </span>
            </TabLink>
            {!slim && extra}
          </div>
        </div>
      </aside>

      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-paper/95 px-4 lg:hidden">
        <Logo href={home} aria-label={homeName} className="inline-flex min-h-11 items-center"><Wordmark /></Logo>
        <div className="flex items-center gap-1">
          {action && <Action href={action.href} className="tool-icon" aria-label={action.label}><action.icon size={20} aria-hidden /></Action>}
          <TabLink href={account.href} className="grid size-11 place-items-center" aria-label={`${t("Account", "खाता")}: ${account.name}`}><span className="grid size-9 place-items-center rounded-full bg-dusk font-display font-bold text-white" aria-hidden>{initial}</span></TabLink>
        </div>
      </header>

      <main id="main" className="min-w-0 pb-28 lg:pb-10">{children}</main>

      <nav aria-label={t("Main", "मुख्य")} className={`fixed inset-x-3 bottom-[max(12px,env(safe-area-inset-bottom))] z-30 flex justify-around rounded-2xl bg-card p-1.5 shadow-[0_12px_30px_-8px_#0d113059] ring-1 ring-line lg:hidden ${slim ? "hidden" : ""}`}>
        {main.slice(0, 4).map((i) => (
          <TabLink key={i.href} href={i.href} aria-current={here(path, i) ? "page" : undefined} className="flex min-h-13 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl text-xs font-semibold text-ink-2 aria-[current=page]:bg-indigo/10 aria-[current=page]:text-indigo">
            <i.icon size={20} strokeWidth={1.9} aria-hidden /> {i.label.split(" ")[0]}
          </TabLink>
        ))}
        <button onClick={() => sheet.current?.showModal()} className="flex min-h-13 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl text-xs font-semibold text-ink-2"><Ellipsis size={20} aria-hidden /> {t("More", "और")}</button>
      </nav>

      <dialog ref={sheet} className="sheet sheet-foot" aria-label={t("More", "और")} onClick={(e) => (e.target === e.currentTarget || (e.target as HTMLElement).closest("a")) && sheet.current?.close()}>
        <div className="p-4">
          <div className="mb-2 flex items-center justify-between gap-3">
            <TabLink href={account.href} className="flex min-h-13 min-w-0 items-center gap-3 rounded-xl px-2">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-dusk font-display font-bold text-white" aria-hidden>{initial}</span>
              <span className="min-w-0"><span className="block truncate font-semibold">{account.name}</span><span className="block truncate text-sm text-muted">{account.line}</span></span>
            </TabLink>
            <button className="tool-icon shrink-0" onClick={() => sheet.current?.close()} aria-label={t("Close", "बंद करें")}><X size={20} aria-hidden /></button>
          </div>
          <div className="grid gap-0.5 border-t border-line pt-2">
            {[...main.slice(4), ...(action ? [action] : []), ...more].map((i) => (
              <SheetLink key={i.href} item={i} inside={i.href.startsWith(start)} />
            ))}
            {extra && <div className="mt-2 px-3 [&_button]:bg-paper-2 [&_button]:text-ink">{extra}</div>}
          </div>
        </div>
      </dialog>
    </div>
    </TabsProvider>
  );
}

function SheetLink({ item: i, inside }: { item: NavItem; inside: boolean }) {
  const To = inside ? TabLink : Link;
  return <To href={i.href} className="flex min-h-12 items-center gap-3 rounded-xl px-3 font-semibold hover:bg-paper-2"><i.icon size={20} strokeWidth={1.9} aria-hidden /> {i.label}</To>;
}

/** The main links, with one highlight that slides to wherever the student goes. It is only a place: StarRows lights the stars there. */
function Glide({ path, children }: { path: string; children: React.ReactNode }) {
  const nav = useRef<HTMLElement>(null);
  const { t } = useLang();
  useLayoutEffect(() => {
    const n = nav.current, on = n?.querySelector<HTMLElement>("[aria-current=page]");
    if (!n) return;
    n.toggleAttribute("data-on", Boolean(on));
    if (on) n.style.setProperty("--y", `${on.offsetTop}px`);
    // Placed first, then allowed to move: it never slides in from nowhere on load.
    const id = requestAnimationFrame(() => n.setAttribute("data-ready", ""));
    return () => cancelAnimationFrame(id);
  }, [path]);
  return <nav ref={nav} aria-label={t("Main", "मुख्य")} className="glide relative grid gap-1">{children}</nav>;
}
