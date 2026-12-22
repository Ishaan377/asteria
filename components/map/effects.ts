import { useCallback, useState } from "react";

/** Whether to keep things still: the device setting, or the app's own "Reduce motion" switch. */
export function reducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.motion === "reduce";
}

export function watchMotion(change: () => void) {
  const query = window.matchMedia("(prefers-reduced-motion: reduce)");
  const observer = new MutationObserver(change);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-motion"] });
  query.addEventListener("change", change);
  return () => {
    query.removeEventListener("change", change);
    observer.disconnect();
  };
}

let webgl: boolean | null = null;
/** Checked once. three.js needs WebGL 2; browsers with graphics acceleration off, or blocked, get the list. */
export function hasWebGL(): boolean {
  if (webgl === null) {
    try {
      const ctx = document.createElement("canvas").getContext("webgl2");
      webgl = Boolean(ctx);
      ctx?.getExtension("WEBGL_lose_context")?.loseContext();
    } catch {
      webgl = false;
    }
  }
  return webgl;
}

/** How big an element is, kept up to date. Put the returned ref on it. */
export function useSize(): [(el: HTMLElement | null) => (() => void) | undefined, { width: number; height: number }] {
  const [size, set] = useState({ width: 0, height: 0 });
  const ref = useCallback((el: HTMLElement | null) => {
    if (!el) return;
    const watch = new ResizeObserver(([e]) => set({ width: Math.round(e.contentRect.width), height: Math.round(e.contentRect.height) }));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return [ref, size];
}
