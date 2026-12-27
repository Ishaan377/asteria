import type { Metadata } from "next";
import Link from "next/link";
import { Wordmark } from "@/components/brand/Logo";
import { aiHelpers } from "@/lib/ai/helpers";

export const metadata: Metadata = { title: "What we keep", description: "What Asteria saves, what the AI sees, and how to delete it all." };

const { adaption, backup } = aiHelpers();

const PARTS: { title: string; body: React.ReactNode[] }[] = [
  { title: "What is saved", body: [
    "Your email, if you give one. A guest has no name and no email.",
    "The text of the notes you add. A PDF is read on your own device and the file itself is never uploaded.",
    "Your maps, answers, mix-ups, medals, tests and to-dos.",
    "It sits in a private database in Ireland, and each account can only read its own rows. The people who run Asteria can reach the database to fix problems.",
  ] },
  { title: "What the AI sees", body: [
    "To build a map, write a question or answer you, Asteria sends the part of your notes it needs, and what you wrote, to Google's Gemini. Your email is never sent.",
    "Asteria uses Google's free service, where Google may use what is sent to improve its products and people may review it. So don't add anything private: no names, health details or passwords.",
    ...(adaption ? [
      "When Google is busy or slow, Adaption steps in and gets the same thing: the notes, answer or photo that job needs. Asteria asks it to store nothing.",
      "In Teach-Back, Adaption asks Aster's questions. For that it gets the concept, its summary and what you say, never your notes. It also reads along while you type so that he can react. You can switch that off beside the text box.",
      "Adaption also works through the questions Asteria writes, to check their answers before you see them.",
    ] : []),
    ...(backup ? ["If Gemini fails, and only if you tick the box that offers it, a free model through OpenRouter may be used."] : []),
    "When Aster has understood you, he keeps a sentence or two of your explanation in his notebook, so that you can read it back. The rest of the conversation is not saved. You can delete a page under Memory.",
    "The sample at /try uses no AI and saves nothing outside your own tab.",
  ] },
  { title: "Deleting it", body: [
    <>Open <Link href="/app/account" className="font-semibold text-indigo underline underline-offset-2">Account</Link> and hold the delete button. Your account, notes, maps and everything else go at once, for good.</>,
    "You can also delete one subject, one set of notes or one remembered mix-up by itself.",
  ] },
  { title: "What it doesn't do", body: [
    "No ads, no tracking and nothing sold. The only cookies are the ones that keep you signed in.",
  ] },
  { title: "Good to know", body: [
    "Asteria is a student project, built for a hackathon. Keep your own copy of your notes.",
    "The AI makes mistakes. Check anything important against your notes or your teacher.",
    `The AI features are for people aged 18 and over, because ${adaption ? "Google's and Adaption's terms require" : "Google's terms for Gemini require"} it. The sample has no AI in it, so anyone can use that.`,
  ] },
];

export default function Privacy() {
  return (
    <main id="main" className="min-h-svh bg-paper">
      <header className="mx-auto max-w-3xl px-5 py-5"><Link href="/" aria-label="Asteria home" className="inline-flex min-h-11 items-center"><Wordmark /></Link></header>
      <article className="mx-auto max-w-3xl px-5 pb-20 pt-6">
        <h1 className="text-[clamp(36px,5vw,60px)] font-bold leading-none tracking-[-0.03em]">What we keep</h1>
        <p className="mt-4 text-lg text-ink-2">The short version: your notes and your progress, for you only, until you delete them.</p>
        {PARTS.map((p) => (
          <section key={p.title} className="mt-10">
            <h2 className="text-2xl font-bold">{p.title}</h2>
            <ul className="mt-3 grid max-w-[40em] list-disc gap-2 pl-5 text-ink-2 marker:text-indigo">{p.body.map((b, i) => <li key={i}>{b}</li>)}</ul>
          </section>
        ))}
        <p className="mt-12 text-sm text-muted">Last changed 24 December 2026.</p>
      </article>
    </main>
  );
}
