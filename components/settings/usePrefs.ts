import { useSyncExternalStore } from "react";
import { readPrefs, watchPrefs, type Prefs } from "@/lib/prefs";

const NOTHING: Prefs = {};
/** What the student has chosen on this device, kept up to date. */
export const usePrefs = () => useSyncExternalStore(watchPrefs, readPrefs, () => NOTHING);
