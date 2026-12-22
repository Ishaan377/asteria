/** The pages a sidebar switches between. `dashboard` is the one that is a place of its own, when there is one. */
export type Tabs = { hrefs: string[]; dashboard: string | null };

/**
 * What opening a tab should do to the browser's history. Tabs are views of one page, so they take each other's place
 * and one Back leaves them all. Coming from a real page (a lesson, a subject, the dashboard) is a step worth keeping.
 * `before` is the page Back would open: when that is already where the student wants to go, go there.
 */
export function tabMove(from: string, to: string, tabs: Tabs, before: string | null): "back" | "replace" | "push" {
  if (from === to) return "replace";
  if (before === to) return "back";
  return tabs.hrefs.includes(from) && from !== tabs.dashboard ? "replace" : "push";
}

type Entries = { entries(): { url: string | null }[]; currentEntry: { index: number } | null };
/** The page behind this one, if it is one of ours and the browser can say. */
export function pageBefore(): string | null {
  const nav = (window as unknown as { navigation?: Entries }).navigation, at = nav?.currentEntry?.index ?? 0;
  const url = at > 0 ? nav!.entries()[at - 1]?.url : null;
  if (!url) return null;
  const { origin, pathname, search } = new URL(url);
  return origin === window.location.origin ? pathname + search : null;
}
