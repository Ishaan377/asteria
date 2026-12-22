import { Wordmark } from "@/components/brand/Logo";
import { StackObject } from "@/components/landing/Stack";
import { pose, STILL } from "@/components/landing/stack-pose";
import Link from "next/link";

/** A page that can't be shown: a wrong address, or something that failed. Always says what to do next. */
export function Lost({ title, line, children }: { title: string; line: string; children: React.ReactNode }) {
  return (
    <main id="main" className="on-night grid min-h-svh grid-rows-[auto_1fr] bg-night [--logo-root:#63e6be]">
      <header className="px-5 py-5 md:px-10"><Link href="/" aria-label="Asteria home" className="inline-flex min-h-11 items-center"><Wordmark /></Link></header>
      <div className="mx-auto grid w-full max-w-6xl items-center gap-10 px-5 pb-20 md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] md:px-10">
        <div>
          <h1 className="text-[clamp(40px,6vw,84px)] font-bold leading-[.95] tracking-[-0.04em]">{title}</h1>
          <p className="mt-5 max-w-[30em] text-lg text-[#c9cff5]">{line}</p>
          <div className="mt-8 flex flex-wrap gap-3">{children}</div>
        </div>
        <div className="hero-stack h-[340px] max-md:hidden"><StackObject still={pose(STILL, 46)} /></div>
      </div>
    </main>
  );
}
