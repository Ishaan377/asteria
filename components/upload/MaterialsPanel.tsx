"use client";

import { BackupChoice, useAIHelpers } from "@/components/ui/BackupChoice";

import { startTransition, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, ClipboardPaste, FileText, Network, Trash2, Upload } from "lucide-react";
import { openMap } from "@/app/app/subjects/actions";
import { deleteMaterial, saveMaterial } from "@/app/app/subjects/materials";
import type { MaterialRow } from "@/lib/db/types";
import { postAI, type AIPhase } from "@/lib/ai/progress";
import { AIWait } from "@/components/ui/AIWait";
import { NotesError, readNotes } from "./notes";

export function MaterialsPanel({ subjectId, materials, hasMap }: { subjectId: string; materials: MaterialRow[]; hasMap: boolean }) {
  const router = useRouter(), { adaption } = useAIHelpers();
  const fileRef = useRef<HTMLInputElement>(null);
  const pasteRef = useRef<HTMLDialogElement>(null);
  const [drag, setDrag] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [building, setBuilding] = useState<AIPhase | "preparing" | "ready" | null>(null);
  const [uploading, setUploading] = useState(false);
  const [pagesRead, setPagesRead] = useState<{ count: number; total: number } | null>(null);
  const [paste, setPaste] = useState({ title: "", text: "" });
  const [pending, start] = useTransition();

  async function handleFiles(files: FileList | File[]) {
    if (uploading || building || !files.length) return;
    setError(null);
    setUploading(true);
    let notice: string | null = null;
    for (const file of [...files]) {
      try {
        setStatus(`Reading ${file.name}…`);
        const notes = await readNotes(file, (count, total) => {
          setStatus(`Reading ${file.name}, page ${count} of ${total}`);
          setPagesRead({ count, total });
        });
        setPagesRead(null);
        setStatus(`Saving notes from ${file.name}…`);
        const r = await saveMaterial({ subjectId, filename: notes.label, pages: notes.pages });
        if (r.error) setError(r.error);
        else if (notes.truncated) notice = `Asteria used the first ${notes.pages.length} pages of ${file.name}.`;
      } catch (e) {
        setError(e instanceof NotesError ? e.message : `Couldn't save ${file.name}. Try again.`);
      }
    }
    setStatus(notice);
    setPagesRead(null);
    setUploading(false);
    if (fileRef.current) fileRef.current.value = "";
    router.refresh();
  }

  function savePaste(e: React.FormEvent) {
    e.preventDefault();
    start(async () => {
      const r = await saveMaterial({ subjectId, filename: paste.title.trim() || "Pasted notes", pages: [paste.text] });
      if (r.error) setError(r.error);
      else {
        setPaste({ title: "", text: "" });
        pasteRef.current?.close();
        router.refresh();
      }
    });
  }

  async function build(starter = false) {
    setError(null);
    setBuilding(starter ? "local" : "preparing");
    try {
      const res = await postAI("/api/ai/map", { subjectId, starter }, setBuilding);
      const body = await res.json();
      if (!res.ok) {
        setBuilding(null);
        setError(body.error ?? "Couldn't build the map.");
        return;
      }
      setBuilding("ready");
      startTransition(() => openMap(body.id));
    } catch {
      setBuilding(null);
      setError("Couldn't reach the server. Check your connection.");
    }
  }

  return (
    <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-4">
      <div
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); void handleFiles(e.dataTransfer.files); }}
        className={`rounded-2xl border-2 border-dashed p-5 text-center transition-colors ${drag ? "border-indigo bg-indigo/10" : "border-line bg-paper"}`}
      >
        <Upload className="mx-auto" aria-hidden />
        <p className="mt-2 font-bold">Drop your notes here</p>
        <p className="text-sm text-muted">PDF of class notes, a textbook chapter or a worksheet</p>
        <div className="mt-3 flex flex-wrap justify-center gap-2">
          <button disabled={uploading || !!building} className="btn btn-soft btn-sm" onClick={() => fileRef.current?.click()}><FileText size={16} aria-hidden /> Choose PDF</button>
          <button disabled={uploading || !!building} className="btn btn-soft btn-sm" onClick={() => pasteRef.current?.showModal()}><ClipboardPaste size={16} aria-hidden /> Paste text</button>
        </div>
        <input disabled={uploading || !!building} ref={fileRef} type="file" accept="application/pdf,.pdf" multiple className="sr-only" onChange={(e) => e.target.files && handleFiles(e.target.files)} aria-label="Choose PDF files" />
      </div>
      <p className="text-sm text-muted">Google&apos;s AI reads your notes to build the map{adaption && ", or Adaption's when Google is busy"}, so leave out anything private. <Link href="/privacy" className="font-semibold underline underline-offset-2">What we keep</Link></p>
      <BackupChoice />

      {status && <p role="status" className="text-sm font-semibold">{status}</p>}
      {pagesRead && <progress className="w-full accent-mint-dark" aria-label="PDF pages read" value={pagesRead.count} max={pagesRead.total} />}
      {error && <p role="alert" className="rounded-xl bg-m-gap/10 text-bad px-4 py-3 text-sm font-semibold">{error}</p>}

      {materials.length > 0 && (
        <ul className="grid gap-1.5" aria-label="Uploaded notes">
          {materials.map((m) => (
            <li key={m.id} className="flex items-center gap-2 rounded-xl bg-paper-2 px-3 py-2">
              <FileText size={16} aria-hidden />
              <span className="flex-1 min-w-0 truncate font-semibold">{m.filename}</span>
              <span className="text-xs text-muted">{m.pages ? `${m.pages} p.` : ""}</span>
              <button disabled={uploading || !!building} className="grid place-items-center size-11 rounded-full hover:bg-card" aria-label={`Remove ${m.filename}`} onClick={() => start(async () => { await deleteMaterial(m.id, subjectId); router.refresh(); })}>
                <Trash2 size={15} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}

      {building === "ready" ? (
        <p className="btn bg-mint" role="status"><Check size={18} aria-hidden /> Map saved. Opening…</p>
      ) : building ? (
        <div className="rounded-2xl bg-paper-2 p-4">
          <AIWait compact phase={building === "preparing" ? undefined : building}
            label={building === "preparing" ? "Loading your saved notes…" : "Finding concepts and linking prerequisites…"} />
        </div>
      ) : (
        materials.length > 0 && (
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
          <button className={`btn ${hasMap ? "btn-ghost" : "btn-primary"}`} onClick={() => build()} disabled={pending || uploading}>
            <Network size={18} aria-hidden /> {hasMap ? "Rebuild map from notes" : "Build my concept map"}
          </button>
          <button className="inline-flex min-h-11 items-center text-sm font-semibold text-ink-2 underline underline-offset-4" onClick={() => build(true)} disabled={pending || uploading}>Make a simple one without AI</button>
          </div>
        )
      )}

      <dialog ref={pasteRef} className="sheet" aria-labelledby="paste-h">
        <form onSubmit={savePaste} className="p-6 grid gap-4">
          <h2 id="paste-h" className="text-2xl font-bold">Paste your notes</h2>
          <label className="grid gap-1.5 font-semibold">
            Title
            <input className="field font-normal" value={paste.title} onChange={(e) => setPaste({ ...paste, title: e.target.value })} placeholder="Chapter 3 notes" />
          </label>
          <label className="grid gap-1.5 font-semibold">
            Notes
            <textarea className="field font-normal min-h-56" value={paste.text} onChange={(e) => setPaste({ ...paste, text: e.target.value })} required maxLength={120_000} />
          </label>
          {error && <p role="alert" className="text-bad font-semibold">{error}</p>}
          <div className="flex gap-2 justify-end">
            <button type="button" className="btn btn-ghost" onClick={() => pasteRef.current?.close()}>Cancel</button>
            <button className="btn btn-primary" disabled={pending || !paste.text.trim()}>Save notes</button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
