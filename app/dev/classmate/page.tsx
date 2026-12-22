import { notFound } from "next/navigation";
import { Preview } from "./Preview";

/** Development only: Aster in both versions, pose by pose. `/dev/classmate/sheet` freezes them, or films the way between two. */
export default function Page() {
  if (process.env.NODE_ENV === "production") notFound();
  return <Preview />;
}
