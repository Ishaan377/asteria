"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext } from "react";
import { pageBefore, tabMove, type Tabs } from "@/lib/tabs";

const Here = createContext<Tabs>({ hrefs: [], dashboard: null });
export const TabsProvider = Here.Provider;

/** Open a tab from code, with the same effect on Back as clicking it. */
export function useTab() {
  const from = usePathname(), tabs = useContext(Here), router = useRouter();
  return (to: string) => {
    const move = tabMove(from, to, tabs, pageBefore());
    if (move === "back") router.back();
    else router[move](to);
  };
}

/** A link to one of the frame's tabs. An ordinary link in every way but one: Back never steps through tabs. */
export function TabLink({ href, ...rest }: Omit<React.ComponentProps<typeof Link>, "href" | "replace" | "onNavigate"> & { href: string }) {
  const from = usePathname(), tabs = useContext(Here), router = useRouter();
  return (
    <Link
      {...rest} href={href} replace={tabMove(from, href, tabs, null) === "replace"}
      onNavigate={(e) => {
        if (tabMove(from, href, tabs, pageBefore()) !== "back") return;
        e.preventDefault();
        router.back();
      }}
    />
  );
}
