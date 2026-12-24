import { notFound } from "next/navigation";

/** Previews for whoever is building Asteria. On the real site none of them exist. */
export default function DevOnly({ children }: { children: React.ReactNode }) {
  if (process.env.NODE_ENV === "production") notFound();
  return children;
}
