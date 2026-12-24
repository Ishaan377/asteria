import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { glance } from "@/lib/ai/glance";

export const maxDuration = 10;
const Body = z.object({ concept: z.string().trim().min(1).max(60), said: z.string().trim().min(1).max(2000), asked: z.string().max(500).optional() });

/** Aster's expression for an explanation that isn't finished yet. One word or null; nothing is saved. */
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Bad request." }, { status: 400 });
  return NextResponse.json({ mood: await glance({ userId: user.id, ...parsed.data, signal: req.signal }) }, { headers: { "cache-control": "no-store" } });
}
