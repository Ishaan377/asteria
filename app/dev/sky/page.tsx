import { notFound } from "next/navigation";
import { SkyLab } from "./SkyLab";

// Development-only bench for the constellation renderer: any sample graph, any state, no page around it.
export default async function DevSky({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const q = await searchParams;
  return <SkyLab graph={q.graph ?? "calculus"} system={q.system ?? null} active={q.active ?? null} path={q.path?.split(",") ?? null} full={q.full !== undefined} height={Number(q.h) || null} />;
}
