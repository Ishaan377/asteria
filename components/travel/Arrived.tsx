"use client";

import { useEffect } from "react";
import { useTravel } from "./TravelProvider";

/** Put on a destination screen: tells a flight above it that there is something to land on. */
export function Arrived({ at }: { at: string }) {
  const { arrived } = useTravel();
  useEffect(() => arrived(), [at, arrived]);
  return null;
}
