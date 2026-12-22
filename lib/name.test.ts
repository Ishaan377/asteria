import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// The app was called Rootmap, then Backtrack until 22 Dec 2026. It is Asteria now.
// Breaks if any page, component, library file or project config still says an old name.
const folders = ["app", "components", "lib"];
const configs = ["package.json", "package-lock.json", "next.config.ts", "proxy.ts"];

const files = [
  ...folders.flatMap((folder) =>
    readdirSync(folder, { recursive: true, withFileTypes: true })
      .filter((d) => d.isFile() && /\.(tsx?|css|sql|mjs|json)$/.test(d.name) && d.name !== "name.test.ts")
      .map((d) => join(d.parentPath, d.name)),
  ),
  ...configs,
];

describe("the app's name", () => {
  it("checks a real set of files", () => {
    expect(files.length).toBeGreaterThan(50);
  });

  it("is Asteria everywhere: no page, component or config still says an old name", () => {
    const left = files.filter((f) => /root ?map|\bbacktrack\b/i.test(readFileSync(f, "utf8")));
    expect(left).toEqual([]);
  });
});
