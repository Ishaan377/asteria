"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLayoutEffect, useRef } from "react";
import { Ellipsis, X, type LucideIcon } from "lucide-react";
import { LogoMark, Wordmark } from "@/components/brand/Logo";
import { useLang } from "@/components/providers/LangProvider";
import { Meteors } from "./Meteors";
import { StarRows } from "./StarRows";
import { TabLink, TabsProvider } from "./tabs";

export type NavItem = { href: string; label: string; icon: LucideIcon; /** Only this exact page counts as being here. */ exact?: boolean };
export type Account = { href: string; name: string; line: string };

const here = (path: string, i: NavItem) => (i.exact ? path === i.href : path === i.href || path.startsWith(`${i.href}/`));
/** In the middle of a lesson or a question, the menu steps back to icons. */
const FOCUS = /\/(rootcause|lesson|teachback|flaw)$/;
/** Nothing moves behind someone who is reading a lesson or answering. */
const THINKING = /\/(rootcause|lesson|teachback|flaw|review)$/;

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
  // The phone keeps four within reach of a thumb and the rest in a sheet. "More" is lit when the open page is one of those.
  const dock = main.slice(0, 4), tucked = [...main.slice(4), ...(action ? [action] : []), ...more], inSheet = path === account.href || tucked.some((i) => here(path, i));
  const thumb = "flex min-h-13 flex-auto flex-col items-center justify-center gap-0.5 rounded-xl px-0.5 text-xs font-semibold text-[#b9c0ee] [&[aria-current]]:text-white";
  const homeName = home === start ? "Asteria home" : t("Asteria, back to the front page", "Asteria, पहले पेज पर वापस");

  return (
    <TabsProvider value={tabs}>
    <div className={`min-h-svh lg:grid ${slim ? "lg:grid-cols-[76px_minmax(0,1fr)]" : "lg:grid-cols-[244px_minmax(0,1fr)]"}`} style={{ "--side": slim ? "76px" : "244px" } as React.CSSProperties}>
      <aside className="on-night side sticky top-0 isolate hidden h-svh flex-col gap-6 overflow-y-auto px-4 py-5 lg:flex [--logo-root:#63e6be]" aria-label={t("Sidebar", "साइडबार")}>
        <StarRows />
        <Logo href={home} className={`inline-flex min-h-11 items-center ${slim ? "justify-center" : "px-2"}`} aria-label={homeName}>{slim ? <LogoMark size={32} /> : <Wordmark />}</Logo>
        <Glide path={path} className="grid gap-1">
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

      {!THINKING.test(path) && <Meteors />}
      <main id="main" className="min-w-0 pb-28 lg:pb-10">{children}</main>

      {/* The phone's sidebar: the same night, the same stars, lying down. */}
      <div className={`dock on-night side fixed inset-x-3 bottom-[max(12px,env(safe-area-inset-bottom))] z-30 isolate overflow-hidden rounded-2xl lg:hidden ${slim ? "hidden" : ""}`}>
        <StarRows fine />
        <Glide path={path} className="flex p-1.5">
          {dock.map((i) => (
            <TabLink key={i.href} href={i.href} aria-current={here(path, i) ? "page" : undefined} className={thumb}>
              <i.icon size={20} strokeWidth={1.9} aria-hidden /> <span>{i.label.split(" ")[0]}</span>
            </TabLink>
          ))}
          <button onClick={() => sheet.current?.showModal()} aria-current={inSheet ? "true" : undefined} aria-haspopup="dialog" className={thumb}><Ellipsis size={20} aria-hidden /> <span>{t("More", "और")}</span></button>
        </Glide>
      </div>

      <dialog ref={sheet} className="sheet sheet-foot on-night side text-white" aria-label={t("More", "और")} onClick={(e) => (e.target === e.currentTarget || (e.target as HTMLElement).closest("a")) && sheet.current?.close()}>
        <div className="relative isolate overflow-hidden p-4">
          <StarRows fine />
          <div className="mb-2 flex items-center justify-between gap-3">
            <TabLink href={account.href} aria-current={path === account.href ? "page" : undefined} className="flex min-h-13 min-w-0 flex-1 items-center gap-3 rounded-xl px-2">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#c3c8ff] font-display font-bold text-night" aria-hidden>{initial}</span>
              <span className="min-w-0"><span className="block truncate font-semibold">{account.name}</span><span className="block truncate text-sm text-[#b9c0ee]">{account.line}</span></span>
            </TabLink>
            <button className="tool-icon shrink-0" onClick={() => sheet.current?.close()} aria-label={t("Close", "बंद करें")}><X size={20} aria-hidden /></button>
          </div>
          <div className="grid gap-0.5 border-t border-white/12 pt-2">
            {tucked.map((i) => (
              <SheetLink key={i.href} item={i} inside={i.href.startsWith(start)} open={here(path, i)} />
            ))}
            {extra && <div className="mt-2 px-3">{extra}</div>}
          </div>
        </div>
      </dialog>
    </div>
    </TabsProvider>
  );
}

function SheetLink({ item: i, inside, open }: { item: NavItem; inside: boolean; open: boolean }) {
  const To = inside ? TabLink : Link;
  return <To href={i.href} aria-current={open ? "page" : undefined} className="flex min-h-12 items-center gap-3 rounded-xl px-3 font-semibold text-[#b9c0ee] aria-[current=page]:text-white"><i.icon size={20} strokeWidth={1.9} aria-hidden /> {i.label}</To>;
}

/** The main links, with one highlight that slides to wherever the student goes, down the sidebar or along the dock. It is only a place: StarRows lights the stars there. */
function Glide({ path, className, children }: { path: string; className: string; children: React.ReactNode }) {
  const nav = useRef<HTMLElement>(null), back = useRef(0);
  const { t } = useLang();
  const slideTo = (on: HTMLElement | null) => {
    const n = nav.current;
    if (!n) return;
    n.toggleAttribute("data-on", Boolean(on));
    if (on) for (const [k, v] of [["--x", on.offsetLeft], ["--y", on.offsetTop], ["--w", on.offsetWidth], ["--h", on.offsetHeight]] as const) n.style.setProperty(k, `${v}px`);
  };
  useLayoutEffect(() => {
    const n = nav.current!, place = () => slideTo(n.querySelector<HTMLElement>("[aria-current]"));
    window.clearTimeout(back.current);
    place();
    // Placed first, then allowed to move: it never slides in from nowhere on load.
    const id = requestAnimationFrame(() => n.setAttribute("data-ready", ""));
    // A turned phone or a larger text size moves the links under it.
    const watch = new ResizeObserver(place);
    watch.observe(n);
    return () => {
      cancelAnimationFrame(id);
      watch.disconnect();
    };
  }, [path]);
  /** The slide starts with the tap, not when the page is ready: drawing a new page is what would make it stutter. */
  const tapped = (e: React.MouseEvent) => {
    const a = (e.target as HTMLElement).closest<HTMLElement>("a");
    if (!a || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    slideTo(a);
    window.clearTimeout(back.current);
    // If the page never came, it goes back to where they still are.
    back.current = window.setTimeout(() => slideTo(nav.current?.querySelector<HTMLElement>("[aria-current]") ?? null), 4000);
  };
  return <nav ref={nav} aria-label={t("Main", "मुख्य")} onClick={tapped} className={`glide relative ${className}`}>{children}</nav>;
}
