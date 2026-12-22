import { expect, it } from "vitest";
import { FREE_MODEL } from "./openrouter";
import { providerName } from "./provider";

it("names the provider that really answered", () => {
  expect(providerName("adaption:glm-5.2")).toBe("Adaption (glm-5.2)");
  expect(providerName("gemini-3.8-flash")).toBe("Gemini (gemini-3.8-flash)");
  expect(providerName(FREE_MODEL)).toBe("NVIDIA through OpenRouter");
});
