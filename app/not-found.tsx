import type { Metadata } from "next";
import Link from "next/link";
import { Lost } from "@/components/shell/Lost";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <Lost title="This page is missing." line="The link may be old, or it belongs to someone else's account.">
      <Link href="/app" className="btn btn-primary">Go to my subjects</Link>
      <Link href="/try" className="btn btn-ghost">Try the sample</Link>
    </Lost>
  );
}
