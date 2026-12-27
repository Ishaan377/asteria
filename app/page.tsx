import type { Metadata } from "next";
import { aiHelpers } from "@/lib/ai/helpers";
import Link from "next/link";
import { ArrowRight, ChevronDown } from "lucide-react";
import { Hero } from "@/components/landing/Hero";
import { MeetHim } from "@/components/classmate/MeetHim";
import { Checker } from "@/components/landing/Checker";
import { Loop } from "@/components/landing/Loop";
import { Board } from "@/components/landing/Board";
import { Magnetic } from "@/components/landing/Magnetic";
import { Stack } from "@/components/landing/Stack";
import { Xray } from "@/components/landing/Xray";

export const metadata: Metadata = {
  title: { absolute: "Asteria: find the gap behind the gap" },
  description: "Drop in your notes. Asteria maps how the ideas connect, then finds the missing foundation behind the topic you're stuck on.",
};

const FAQ = [
  { q: "Is it free?", a: "Yes. There is a daily limit on AI requests so it stays free for everyone." },
  { q: "What happens to my notes?", a: "A PDF is read on your own device and never uploaded. Its text is saved to your account, where only you can read it, and sent to Google's AI" + (aiHelpers().adaption ? ", or Adaption's when Google is busy," : "") + " to build the map and the questions. Leave out anything private. You can delete it all from Account." },
  { q: "Can the AI be wrong?", a: "Yes. Lessons cite the page of your notes they come from so you can check. The diagnosis questions are multiple choice, marked against a fixed answer key the moment you pick." },
  { q: "Do I need an account?", a: "No. Start as a guest; add an email later, under Account, to keep your work and use it on another device." },
  { q: "Does it work in Hindi?", a: "Menus and speech input switch to Hindi in Settings. The AI answers in the language of your notes." },
];

const H2 = "text-[clamp(34px,4.6vw,64px)] font-bold tracking-[-0.035em]";

export default function Home() {
  return (
    <main id="main">
      <Hero />

      <section className="px-5 pb-24 pt-16 md:px-10 md:pb-32 md:pt-24" aria-labelledby="why-h">
        <div className="mx-auto max-w-6xl">
          <h2 id="why-h" className={H2}>Both wrong. For different reasons.</h2>
          <p className="mt-5 max-w-[36em] text-lg text-ink-2">Same question, same zero, same advice. Slide the X-ray across to see what each student actually needs.</p>
          <Xray />
          <p className="mt-10 flex flex-wrap items-center gap-x-5 gap-y-3">
            <Link href="/try?topic=slope" className="btn btn-primary">Answer it yourself <ArrowRight size={18} aria-hidden /></Link>
            <span className="text-muted">See what it finds in you.</span>
          </p>
        </div>
      </section>

      <Stack />

      <section id="how" className="scroll-mt-4 px-5 pb-24 pt-24 md:px-10 md:pt-32" aria-labelledby="how-h">
        <div className="mx-auto max-w-6xl">
          <h2 id="how-h" className={H2}>It works backwards until it finds solid ground.</h2>
          <Loop />
        </div>
      </section>

      <section className="chk-section px-5 pb-24 pt-24 md:px-10 md:pt-32" aria-labelledby="checker-h">
        <div className="mx-auto max-w-6xl">
          <h2 id="checker-h" className={H2}>The AI gets marked too.</h2>
          <p className="mt-5 max-w-[36em] text-lg text-ink-2">AI gets answers wrong. So before a question reaches you, a second AI has to solve it without being told the answer. If they disagree, a third one decides. Can you spot what it spotted?</p>
          <Checker />
        </div>
      </section>

      <MeetHim />

      <section className="px-5 pb-24 pt-24 md:px-10 md:pt-32" aria-labelledby="faq-h">
        <div className="mx-auto grid max-w-6xl gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <div>
            <h2 id="faq-h" className="text-[clamp(30px,3.4vw,46px)] font-bold">Fair questions</h2>
            <p className="mt-5 max-w-[34em] text-ink-2">Does it actually help? You can check. Asteria has a pilot mode: students join with a code, take a short quiz, use it, then take a matched quiz with different questions.</p>
            <p className="mt-3 max-w-[34em] text-ink-2">Quizzes are marked against a fixed key, never by the AI, and the results show everyone, including the students it didn&apos;t help.</p>
          </div>
          <div className="divide-y divide-line border-y border-line">
            {FAQ.map((f) => (
              <details key={f.q} className="group">
                <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 py-3 font-display text-lg font-semibold [&::-webkit-details-marker]:hidden">{f.q}<ChevronDown size={20} className="shrink-0 text-muted transition-transform duration-200 group-open:rotate-180" aria-hidden /></summary>
                <p className="max-w-[40em] pb-5 text-ink-2">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="px-4 pb-4 md:px-6" aria-labelledby="end-h">
        <div className="on-night rounded-[32px] bg-night px-6 py-16 md:px-14 md:py-24">
          <div className="mx-auto grid max-w-6xl items-center gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
            <Board />
            <div>
              <h2 id="end-h" className="text-[clamp(36px,4.4vw,62px)] font-bold leading-none tracking-[-0.04em]">What are you stuck on?</h2>
              <p className="mt-5 text-lg text-[#c9cff5]">Drop in your own notes, for any subject. Two minutes later you know where to start.</p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Magnetic href="/login">Use my own notes <ArrowRight size={18} aria-hidden /></Magnetic>
                <Link href="/try?guide=on" className="btn btn-ghost">Take the tour first</Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      <footer className="flex flex-wrap justify-between gap-x-8 gap-y-2 px-5 py-8 text-sm text-muted md:px-10">
        <p>Asteria. AI output can be wrong: check it against your notes. <Link href="/privacy" className="underline underline-offset-4">What we keep</Link></p>
        <p>Built for ForgeHacks, December 2026.</p>
      </footer>
    </main>
  );
}
