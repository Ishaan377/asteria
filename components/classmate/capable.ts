import { hasWebGL, watchMotion } from "@/components/map/effects";
import { watchMarks } from "@/lib/prefs";

/** Remembered for this visit: the 3D version ran too slowly here, so don't try it again. */
const SLOW = "asteria.classmate.flat", listeners = new Set<() => void>();
export const tooSlow = () => {
  try { window.sessionStorage.setItem(SLOW, "yes"); } catch { /* A private window: he is only tried again next time. */ }
  listeners.forEach((l) => l());
};

/** The graphics chip's name, or null without 3D graphics. Looked up once: it takes a moment. */
let chip: string | null | undefined;
function graphics() {
  if (chip !== undefined) return chip;
  const gl = document.createElement("canvas").getContext("webgl2");
  if (!gl) return (chip = null);
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  chip = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  gl.getExtension("WEBGL_lose_context")?.loseContext();
  return chip;
}

/** Whether this device should get the 3D classmate, and the reason in a few words. The flat one is never worse, only flatter. */
export function capable(): { solid: boolean; why: string } {
  const no = (why: string) => ({ solid: false, why }), nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.motion === "reduce") return no("motion is turned down");
  try { if (window.sessionStorage.getItem(SLOW)) return no("3D ran slowly earlier"); } catch { /* No storage: carry on. */ }
  if (nav.connection?.saveData) return no("data saver is on");
  if ((nav.hardwareConcurrency || 8) < 4) return no("a small processor");
  if ((nav.deviceMemory ?? 8) < 4) return no("not much memory");
  const card = graphics();
  if (card === null) return no("no 3D graphics");
  // Drawn by the processor instead of a graphics chip: it would work, slowly.
  if (/swiftshader|llvmpipe|software|basic render/i.test(card)) return no("no graphics chip");
  return { solid: true, why: "a graphics chip and room to spare" };
}

/** What the student asked for in Settings, if anything. */
export const asked = () => document.documentElement.dataset.aster as "flat" | "solid" | undefined;
/** Whether Aster is drawn in 3D right now: the student's own choice where the browser can do it, or else whatever suits the device. */
export const inSolid = () => { const want = asked(); return want ? want === "solid" && hasWebGL() : capable().solid; };
/** Calls back when the answer to that may have changed. */
export function watchSolid(change: () => void) {
  const unwatch = [watchMarks(change, "aster"), watchMotion(change)];
  listeners.add(change);
  return () => {
    unwatch.forEach((end) => end());
    listeners.delete(change);
  };
}
