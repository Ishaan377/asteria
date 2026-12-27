"use client";

import { Award, ClipboardCheck, FilePlus2, House, Orbit, Settings } from "lucide-react";
import { Frame } from "@/components/shell/Frame";
import { SoundToggle } from "@/components/ui/SoundToggle";
import { Guide } from "./Guide";
import { useSample } from "./SampleProvider";
import { StartOver } from "./StartOver";

/** The sample, in the app's own frame. Every item here works without an account, on this tab's data alone. */
export function TryShell({ children }: { children: React.ReactNode }) {
  const { session } = useSample();
  const proven = Object.values(session.mastery).filter((m) => m === "green").length;
  return (
    <Frame
      home="/"
      main={[
        { href: "/try", label: "Home", icon: House, exact: true },
        { href: "/try/map", label: "Map", icon: Orbit },
        { href: "/try/test", label: "Tests", icon: ClipboardCheck },
        { href: "/try/medals", label: "Medals", icon: Award },
      ]}
      action={{ href: "/login", label: "Use my own notes", icon: FilePlus2 }}
      more={[{ href: "/try/settings", label: "Settings", icon: Settings }]}
      account={{ href: "/try/account", name: "Guest", line: proven ? `${proven} proven` : "Sample" }}
      extra={<SoundToggle className="tool-icon shrink-0 !text-inherit hover:!bg-white/10" />}
    >
      <div className="flex min-h-[calc(100svh-56px)] flex-col lg:min-h-svh">
        <div className="flex-1">{children}</div>
        <footer className="mx-auto mt-8 flex w-full max-w-[1360px] flex-wrap items-center gap-x-6 gap-y-3 px-4 pb-6 sm:px-6 lg:px-8">
          <p className="min-w-0 max-w-2xl flex-1 basis-80 text-sm text-muted">
            This sample runs on questions, lessons and a classmate script written in advance: no AI, no account, nothing saved outside this tab. With your own notes, Asteria&apos;s AI writes them from your pages.
          </p>
          <StartOver />
        </footer>
      </div>
      <Guide />
    </Frame>
  );
}
