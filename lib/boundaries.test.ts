import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";

// Next.js can render a browser component from the server, but calling a plain function that lives in a
// "use client" file throws when the page is opened. Types, lint and unit tests don't see it, so this does.
const walk = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : /\.tsx?$/.test(e.name) && !/\.test\./.test(e.name) ? [join(dir, e.name)] : []));
const read = (file: string) => readFileSync(file, "utf8");
const isClient = (source: string) => /^\s*(\/\/.*\s*|\/\*[\s\S]*?\*\/\s*)*["']use client["']/.test(source);
const resolve = (from: string, path: string) => {
  const base = path.startsWith("@/") ? path.slice(2) : join(dirname(from), path);
  return [`${base}.tsx`, `${base}.ts`, join(base, "index.ts"), join(base, "index.tsx")].find((f) => existsSync(f));
};

/** Files the server runs: pages, layouts and actions, plus what they import, stopping at "use client". */
function serverFiles() {
  const seen = new Set<string>(), queue = walk("app");
  while (queue.length) {
    const file = queue.pop()!;
    if (seen.has(file) || isClient(read(file))) continue;
    seen.add(file);
    for (const [, path] of read(file).matchAll(/from\s+["']((?:@\/|\.)[^"']+)["']/g)) {
      const next = resolve(file, path);
      if (next) queue.push(next);
    }
  }
  return [...seen];
}

/** Names a file brings in from browser-only files that are neither components nor types. */
function crossings(file: string) {
  return [...read(file).matchAll(/import\s+(?!type\b)(?:\w+\s*,\s*)?\{([^}]+)\}\s*from\s*["']((?:@\/|\.)[^"']+)["']/g)].flatMap(([, names, path]) => {
    const target = resolve(file, path);
    if (!target || !isClient(read(target))) return [];
    return names.split(",").map((n) => n.trim()).filter((n) => n && !n.startsWith("type ") && !/^[A-Z]\w*[a-z]/.test(n)).map((n) => `${file} uses ${n} from ${target}`);
  });
}

describe("the line between server and browser", () => {
  const files = serverFiles();
  it("covers the app's pages and what they import", () => {
    expect(files.length).toBeGreaterThan(60);
    expect(files.map((f) => f.replaceAll("\\", "/"))).toContain("app/app/memory/page.tsx");
  });
  it("the server never uses a plain function or value from a browser-only file", () => expect(files.flatMap(crossings)).toEqual([]));
});
