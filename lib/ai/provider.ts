/** Who wrote an answer, as shown to the student: the company, and the exact model id. */
export function providerName(model: string): string {
  if (model.startsWith("adaption:")) return `Adaption (${model.slice("adaption:".length)})`;
  if (model.startsWith("nvidia/")) return "NVIDIA through OpenRouter";
  return `Gemini (${model})`;
}
