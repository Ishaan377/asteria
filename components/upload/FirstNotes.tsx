"use client";

import Link from "next/link";
import { startTransition, useEffect, useId, useRef, useState } from "react";
import { ArrowRight, Check, ClipboardPaste, FileText, Upload, X } from "lucide-react";
import { openMap, startSubject } from "@/app/app/subjects/actions";
import { AIWait } from "@/components/ui/AIWait";
import { useAIHelpers } from "@/components/ui/BackupChoice";
import { postAI, type AIPhase } from "@/lib/ai/progress";
import { nameFrom, NotesError, readNotes, type Notes } from "./notes";

/** The start, in one place: drop in the notes, say what they're for, get the map. */
export function FirstNotes() {
  const id = useId(), file = useRef<HTMLInputElement>(null), here = useRef(true);
  const [notes, setNotes] = useState<Notes | null>(null), [text, setText] = useState(""), [pasting, setPasting] = useState(false), [name, setName] = useState("");
  const [reading, setReading] = useState<{ page: number; total: number } | null>(null), [over, setOver] = useState(false), [error, setError] = useState<string | null>(null);
  const [work, setWork] = useState<"saving" | "building" | null>(null), [phase, setPhase] = useState<AIPhase>();
  // Kept if the map fails, so trying again doesn't make a second subject.
  const [saved, setSaved] = useState<string | null>(null);
  const ready = Boolean(notes || text.trim().length > 40), { adaption } = useAIHelpers();

  // Someone who went to look at another page while it was working shouldn't be pulled back to the map.
  useEffect(() => {
    here.current = true;
    return () => void (here.current = false);
  }, []);

  async function take(f: File | undefined) {
    if (!f || reading) return;
    setError(null);
    setReading({ page: 0, total: 1 });
    try {
      setNotes(await readNotes(f, (page, total) => setReading({ page, total })));
      setPasting(false);
      setName((n) => n || nameFrom(f.name));
    } catch (e) {
      setError(e instanceof NotesError ? e.message : "Couldn't read that file. Try another one.");
    } finally {
      setReading(null);
      if (file.current) file.current.value = "";
    }
  }

  async function build(e: React.FormEvent) {
    e.preventDefault();
    if (!ready || work) return;
    setError(null);
    try {
      let subject = saved;
      if (!subject) {
        setWork("saving");
        const r = await startSubject({ name, filename: notes?.label ?? "Pasted notes", pages: notes?.pages ?? [text] });
        if (!r.id) throw new NotesError(r.error ?? "Couldn't save your notes. Try again.");
        setSaved((subject = r.id));
      }
      setWork("building");
      const res = await postAI("/api/ai/map", { subjectId: subject, starter: false }, setPhase), body = await res.json();
      if (!res.ok) throw new NotesError(body.error ?? "Couldn't build the map. Your notes are saved, so try again.");
      if (here.current) startTransition(() => openMap(body.id));
    } catch (e) {
      setWork(null);
      setPhase(undefined);
      setError(e instanceof NotesError ? e.message : "Couldn't reach the server. Check your connection and try again.");
    }
  }

  if (work)
    return (
      <div className="daylight grid gap-4 rounded-[22px] bg-card p-6 sm:p-7">
        <p className="flex items-center gap-2.5 font-semibold text-good"><Check size={19} aria-hidden /> {notes ? `Read ${notes.pages.length} ${notes.pages.length === 1 ? "page" : "pages"}` : "Read your notes"}</p>
        {work === "building" && <p className="flex items-center gap-2.5 font-semibold text-good"><Check size={19} aria-hidden /> Saved to {name.trim() || "your subject"}</p>}
        <AIWait compact phase={phase} label={work === "saving" ? "Saving your notes…" : "Working out what depends on what…"} />
      </div>
    );

  return (
    <form onSubmit={build} className="daylight grid gap-4 rounded-[22px] bg-card p-5 sm:p-6">
      {notes ? (
        <div className="flex items-center gap-3 rounded-2xl bg-paper-2 py-2 pl-4 pr-2">
          <FileText size={20} className="shrink-0 text-indigo" aria-hidden />
          <p className="min-w-0 flex-1"><span className="block truncate font-semibold">{notes.label}</span><span className="block text-sm text-muted">{notes.pages.length} {notes.pages.length === 1 ? "page" : "pages"} read{notes.truncated && ". The rest is too much for one map"}</span></p>
          <button type="button" className="tool-icon shrink-0" aria-label="Use something else" onClick={() => setNotes(null)}><X size={18} aria-hidden /></button>
        </div>
      ) : pasting ? (
        <div className="grid gap-1.5">
          <div className="flex items-center justify-between gap-3">
            <label htmlFor={`${id}-text`} className="font-semibold">Your notes</label>
            <button type="button" className="inline-flex min-h-11 items-center text-sm font-semibold text-indigo" onClick={() => setPasting(false)}>Use a PDF instead</button>
          </div>
          <textarea id={`${id}-text`} className="field min-h-40" value={text} onChange={(e) => setText(e.target.value)} maxLength={120_000} placeholder="Paste a page or two. Headings help." autoFocus />
        </div>
      ) : (
        <div
          onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); void take(e.dataTransfer.files[0]); }}
          className={`grid justify-items-center gap-3 rounded-2xl border-2 border-dashed px-4 py-7 text-center transition-colors ${over ? "border-indigo bg-indigo/10" : "border-line bg-paper"}`}
        >
          <Upload size={26} className="text-indigo" aria-hidden />
          <p className="font-display text-lg font-semibold" role="status">{reading ? `Reading page ${reading.page} of ${reading.total}…` : "Drop your notes here"}</p>
          <div className="flex flex-wrap justify-center gap-2">
            <button type="button" className="btn btn-soft btn-sm" disabled={Boolean(reading)} onClick={() => file.current?.click()}><FileText size={16} aria-hidden /> Choose a PDF</button>
            <button type="button" className="btn btn-soft btn-sm" disabled={Boolean(reading)} onClick={() => { setPasting(true); setError(null); }}><ClipboardPaste size={16} aria-hidden /> Paste text</button>
          </div>
        </div>
      )}
      <input ref={file} type="file" accept="application/pdf,.pdf" className="sr-only" tabIndex={-1} aria-label="Choose a PDF of your notes" onChange={(e) => void take(e.target.files?.[0])} />
      <label className="grid gap-1.5 font-semibold">
        What are they for?
        <input className="field font-normal" value={name} onChange={(e) => setName(e.target.value)} placeholder="Physics: circuits" maxLength={80} required />
      </label>
      {error && <p role="alert" className="rounded-xl bg-m-gap/10 px-4 py-3 text-sm font-semibold text-bad">{error}</p>}
      <button className="btn btn-primary" disabled={!ready || !name.trim()}>{saved ? "Try again" : "Build my map"} <ArrowRight size={18} aria-hidden /></button>
      <p className="text-sm text-muted">Google&apos;s AI reads your notes to build it{adaption && ", or Adaption's when Google is busy"}, so leave out anything private. <Link href="/privacy" className="font-semibold underline underline-offset-2">What we keep</Link></p>
    </form>
  );
}
