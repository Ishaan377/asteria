import { notFound } from "next/navigation";
import { Wordmark } from "@/components/brand/Logo";
import { StackObject } from "@/components/landing/Stack";
import { pose, STILL } from "@/components/landing/stack-pose";

/**
 * Development only. The picture a shared link shows: open this at 1200×630 and save the screenshot as
 * app/opengraph-image.png. ?tall fits 1200×800, the shape project galleries use.
 */
export default async function DevPoster({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const tall = (await searchParams).tall !== undefined;
  return (
    <main id="main" className="on-night relative grid w-[1200px] grid-cols-[545px_1fr] overflow-hidden bg-night p-[64px] [--logo-root:#63e6be]" style={{ height: tall ? 800 : 630 }}>
      <div className="flex flex-col">
        <span className="origin-top-left scale-[1.35]"><Wordmark /></span>
        <h1 className="mt-auto text-[88px] font-bold leading-[.94] tracking-[-0.045em]">Find the gap behind the gap.</h1>
        <p className="mt-7 max-w-[17em] text-[27px] leading-snug text-[#c9cff5]">See what a hard topic rests on, and which piece you&apos;re missing.</p>
      </div>
      <div className="poster-stack"><StackObject still={pose(STILL, tall ? 84 : 62)} /></div>
    </main>
  );
}
