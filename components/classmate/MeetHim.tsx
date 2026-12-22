"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import type { PoseName } from "./actor";
import { Bubble } from "./Bubble";
import { Classmate } from "./Classmate";

/** What he says to someone who has just scrolled to him, and how he stands while he says it. */
const LINES: { pose: PoseName; say: string; for: number }[] = [
  { pose: "surprised", say: "Oh! You're here!", for: 1900 },
  { pose: "hello", say: "Hi! It's me.", for: 3600 },
  { pose: "gotit", say: "Curiosity killed the cat, but I'm no cat. hehe", for: 5200 },
  { pose: "shy", say: "I did go to class. Just not the right one.", for: 5200 },
  { pose: "unclear", say: "Have you seen my pencil?", for: 4400 },
  { pose: "ask", say: "So, what did I miss?", for: 4800 },
];

/** The intro page's section about Teach-Back: him, waving. */
export function MeetHim({ version = "auto" }: { version?: "auto" | "flat" | "solid" }) {
  const box = useRef<HTMLElement>(null), [at, setAt] = useState(-1), [seen, setSeen] = useState(false);
  useEffect(() => {
    // He only notices you once you can properly see him.
    const watch = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.45 });
    watch.observe(box.current!);
    return () => watch.disconnect();
  }, []);
  useEffect(() => {
    if (!seen) return;
    const id = window.setTimeout(() => setAt((i) => (i + 1 < LINES.length ? i + 1 : 1)), at < 0 ? 900 : LINES[at].for);
    return () => window.clearTimeout(id);
  }, [seen, at]);
  const line = LINES[at];
  return (
    <section ref={box} className="px-4 md:px-6" aria-labelledby="friend-h">
      <div className="mx-auto grid max-w-6xl overflow-clip rounded-[32px] bg-[#dde1ff] lg:min-h-[560px] lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)]">
        <div className="relative order-2 h-[520px] lg:order-1 lg:h-auto">
          <div className="absolute left-[-3%] bottom-[-14%] aspect-square w-[88%] lg:w-[78%] max-w-[520px] rounded-full bg-[#c3c9ff]" aria-hidden />
          <Classmate pose={line?.pose ?? "listen"} version={version} watch className="absolute bottom-3 left-[-2%] h-[430px] w-[330px] sm:left-[2%] lg:bottom-4 lg:left-[-2%] lg:h-[540px] lg:w-[400px]" title="Aster, a boy with curly hair, big round glasses and a pencil he has lost in his hair" />
          {line && <Bubble key={line.say} beside="lg" text={line.say} className="!absolute bottom-[424px] left-[26%] max-w-[66%] font-display text-[1.02rem] font-semibold leading-snug lg:bottom-[366px] lg:left-[59%] lg:max-w-[250px] lg:text-[1.2rem]" />}
        </div>
        <div className="order-1 self-center px-6 pb-2 pt-10 md:px-12 lg:order-2 lg:py-14 lg:pl-2">
          <h2 id="friend-h" className="text-[clamp(34px,4.4vw,60px)] font-bold leading-[0.98] tracking-[-0.035em]">Meet Aster. He missed class. Again.</h2>
          <p className="mt-5 max-w-[30em] text-lg text-ink-2">Explain a topic to him in your own words. He asks the questions you hoped nobody would, and by the time he gets it, so do you.</p>
          <Link href="/try/teachback?node=fractions" className="btn btn-primary mt-7">Teach him something <ArrowRight size={18} aria-hidden /></Link>
        </div>
      </div>
    </section>
  );
}
