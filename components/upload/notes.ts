import { chunkPages } from "@/lib/pdf/chunk";

export type Notes = { label: string; pages: string[]; /** Only the first part fits in one map. */ truncated: boolean };
/** Something the student can do something about, in words meant for them. */
export class NotesError extends Error {}

/** Reads a PDF here in the browser. The file itself never leaves the device: only its text, and only what a map can use. */
export async function readNotes(file: File, onPage: (page: number, total: number) => void): Promise<Notes> {
  if (file.type !== "application/pdf" && !/\.pdf$/i.test(file.name)) throw new NotesError("That isn't a PDF. Choose one, or paste your notes as text.");
  if (file.size > 25 * 1024 * 1024) throw new NotesError(`${file.name} is over 25 MB. Try one chapter of it.`);
  let pages: string[];
  try {
    const { extractPdfPages } = await import("@/lib/pdf/extract");
    pages = await extractPdfPages(file, onPage);
  } catch {
    throw new NotesError(`Couldn't open ${file.name}. Is it locked with a password?`);
  }
  const used = chunkPages(pages);
  if (used.empty) throw new NotesError(`${file.name} has no text in it, so it's probably a scan or photos. Paste the text instead.`);
  return { label: file.name, pages: pages.slice(0, used.pagesUsed), truncated: used.truncated };
}

/** "Unit 4 - circuits (final).pdf" as something to call a subject. */
export function nameFrom(file: string): string {
  const words = file.replace(/\.pdf$/i, "").replace(/[_-]+/g, " ").replace(/\((?:\d+|final|copy|new)\)/gi, "").replace(/\s+/g, " ").trim();
  return words ? (words[0].toUpperCase() + words.slice(1)).slice(0, 80) : "";
}
