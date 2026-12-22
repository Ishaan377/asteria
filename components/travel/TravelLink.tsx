"use client";

import Link from "next/link";
import { useEffect } from "react";
import { travelReason, travelRoute } from "@/lib/graph/route";
import { useStudy } from "./StudyProvider";
import { useTravel } from "./TravelProvider";

/**
 * A link to a learning screen about concept `to`. It is an ordinary link (new tab, copy address, Back all work);
 * when followed in place, the map carries the student there along the real prerequisite route.
 */
export function TravelLink({ href, to, why, children, ...rest }: { href: string; to: string; /** Said on the way when the route itself has nothing to explain. */ why?: string } & Omit<React.ComponentProps<typeof Link>, "href">) {
  const study = useStudy();
  const { begin, prepare } = useTravel();
  const graph = study?.graph, mastery = study?.mastery, from = study?.current;
  const flies = Boolean(graph && from && from !== to);
  useEffect(() => {
    if (flies && graph && mastery) prepare(graph, mastery);
  }, [flies, graph, mastery, prepare]);

  return (
    <Link
      {...rest}
      href={href}
      onNavigate={(e) => {
        if (!graph || !mastery) return;
        const name = (id: string) => graph.nodes.find((n) => n.id === id)?.name ?? id;
        const route = travelRoute(graph, from, to);
        if (!begin({ href, route, name: name(to), why: travelReason(route, name, mastery[from ?? ""] === "green") || why || "", graph, mastery })) e.preventDefault();
      }}
    >
      {children}
    </Link>
  );
}
