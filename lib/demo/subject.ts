import type { Mastery } from "@/lib/graph/types";
import { orderedStates } from "@/lib/states";
import { demoGraph } from "./calculus";

/** The sample course, as the rest of the app sees a subject. */
export const sampleSubject = (mastery: Record<string, Mastery>) => ({ id: "calculus", name: "Differential calculus", color: "#3d8bd4", icon: "calculator", states: orderedStates(demoGraph, mastery) });
