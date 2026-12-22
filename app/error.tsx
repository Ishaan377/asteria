"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Lost } from "@/components/shell/Lost";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <Lost title="That page didn't load." line="It failed on our side, not yours. Anything you had already saved is still there.">
      <button className="btn btn-primary" onClick={() => retry()}>Try again</button>
      <Link href="/" className="btn btn-ghost">Front page</Link>
    </Lost>
  );
}
