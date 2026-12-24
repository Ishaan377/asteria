import { describe, expect, it, vi } from "vitest";
import { endWhole, strictFormat } from "./adaption";

vi.mock("server-only", () => ({}));

describe("endWhole", () => {
  // Breaks if a student reads a sentence that stops in the middle, as "matching the notes' worked style (6/" did.
  it("drops the half sentence at a limit, or the half word when there is only one sentence", () => {
    expect(endWhole("Your example is right. It shows the link between the two, matching the notes' worked style (6/2 = 3).", 95)).toBe("Your example is right. It shows the link between the two, matching the notes' worked style…");
    expect(endWhole("You put it clearly and gave an example that works. Then you said that the current goes up with it.", 78)).toBe("You put it clearly and gave an example that works.");
  });
  it("leaves alone what fits, and what happens to end well at the limit", () => {
    expect(endWhole("Short", 200)).toBe("Short");
    expect(endWhole("Ends just right.", 16)).toBe("Ends just right.");
    expect(endWhole("Ends just right. And more", 16)).toBe("Ends just right.");
  });
});

it("asks for fewer words than fit in each limit, and leaves room to finish the sentence", () => {
  const format = strictFormat({ type: "object", properties: { note: { type: "string", maxLength: 200, description: "one sentence" } } });
  expect(format).toMatchObject({ required: ["note"], properties: { note: { maxLength: 320, description: "one sentence (at most 25 words)" } } });
});
