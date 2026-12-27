import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Breaks if the package or the page titles stop saying Asteria.
const read = (file: string) => readFileSync(file, "utf8");

describe("the app's name", () => {
  it("is asteria in the package", () => {
    expect(JSON.parse(read("package.json")).name).toBe("asteria");
  });

  it("is Asteria in the page titles and the link preview", () => {
    const layout = read("app/layout.tsx");
    expect(layout).toContain('template: "%s · Asteria"');
    expect(layout).toContain('siteName: "Asteria"');
  });
});
