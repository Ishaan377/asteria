import { describe, expect, it } from "vitest";
import { sayable, stillTrue } from "./glance";

describe("sayable", () => {
  // Breaks if Aster judges half a sentence: "more resistance means" is not a mistake yet.
  it("waits for a full stop while they type, and takes everything once they pause", () => {
    expect(sayable("More resistance means more curr", false)).toBeNull();
    expect(sayable("Voltage is what pushes the current. More resistance means mo", false)).toBe("Voltage is what pushes the current.");
    expect(sayable("Voltage is what pushes the current. More resistance means mo", true)).toBe("Voltage is what pushes the current. More resistance means mo");
    expect(sayable("प्रकाश से पौधे अपना खाना बनाते हैं। फिर", false)).toBe("प्रकाश से पौधे अपना खाना बनाते हैं।");
  });
  it("doesn't react to a few words, or take a decimal point for the end of a sentence", () => {
    expect(sayable("It is a rule.", true)).toBeNull();
    expect(sayable("Divide it by 2.5 and then you get th", false)).toBeNull();
  });
});

describe("stillTrue", () => {
  const look = { said: "More resistance means more current.", mood: "puzzled" as const };
  // Breaks if he keeps looking confused after the student has fixed the mistake.
  it("holds while they carry on, and ends as soon as they change what he reacted to", () => {
    expect(stillTrue(look, "More resistance means more current. Because")).toBe("puzzled");
    expect(stillTrue(look, "More resistance means less current. Because")).toBeNull();
    expect(stillTrue(look, "")).toBeNull();
    expect(stillTrue(null, "anything")).toBeNull();
    expect(stillTrue({ said: "Hello", mood: "curious" }, "Hello")).toBeNull();
  });
});
