import { describe, expect, it } from "vitest";
import { nameFrom } from "@/components/upload/notes";
import { lookFor } from "./subject-look";

describe("lookFor", () => {
  it("reads the subject from its name, and has something plain for the rest", () => {
    const icons = (names: string[]) => names.map((n) => lookFor(n).icon);
    expect(icons(["Physics: circuits", "Further Mathematics", "Cell biology", "Biochemistry", "Organic chemistry", "Computer science", "World history", "English literature", "Unit 4", "Career planning"]))
      .toEqual(["atom", "calculator", "dna", "dna", "flask", "code", "globe", "pen", "book", "book"]);
  });
});

describe("nameFrom", () => {
  it("makes a file's name fit to read", () => {
    expect(nameFrom("unit-4_circuits (1).pdf")).toBe("Unit 4 circuits");
    expect(nameFrom("Chapter 3.PDF")).toBe("Chapter 3");
    expect(nameFrom(".pdf")).toBe("");
  });
});
