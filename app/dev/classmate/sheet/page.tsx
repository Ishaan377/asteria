import { notFound } from "next/navigation";
import type { PoseName } from "@/components/classmate/actor";
import { Film, Sheet } from "./Sheet";

/** Development only: every pose side by side. ?at=1.4 seconds in, ?only=think,ask, ?night, ?live to see them move, ?v=3d for the model, ?film=think,gotit for the way between two. */
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const q = await searchParams;
  if (q.film) { const [from, to] = q.film.split(",") as PoseName[]; return <Film from={from} to={to} solid={q.v === "3d"} />; }
  return <Sheet at={Number(q.at ?? 1.4)} only={q.only} night={q.night !== undefined} live={q.live !== undefined} solid={q.v === "3d"} />;
}
