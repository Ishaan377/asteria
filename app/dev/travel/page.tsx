import { notFound } from "next/navigation";
import { TravelLab } from "./TravelLab";

/** Development only: every kind of trip between concepts, with a destination as slow as you like. */
export default async function DevTravel({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { at = "slope", graph = "demo", slow = "0" } = await searchParams;
  const ms = Math.min(8000, Number(slow) || 0);
  if (ms) await new Promise((r) => setTimeout(r, ms));
  return <TravelLab at={at} which={graph} slow={ms} />;
}
