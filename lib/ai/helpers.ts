import "server-only";
import { asterModel } from "./adaption";

/** Which AI services besides Gemini are switched on, for the notices that say where someone's words go. */
export const aiHelpers = () => ({ adaption: Boolean(asterModel(process.env)), backup: Boolean(process.env.OPENROUTER_API_KEY?.trim()) });
