/**
 * Four quiet cues for the map, made on the spot with Web Audio: no files to load. Off until the student turns it
 * on, remembered on this device only, and every sound can be stopped the moment its movement is interrupted.
 */
export type Cue = "select" | "enter" | "travel" | "arrive";
const KEY = "asteria.sound";
const listeners = new Set<() => void>();

export function soundOn(): boolean {
  try {
    return localStorage.getItem(KEY) === "on";
  } catch {
    return false;
  }
}
export function watchSound(cb: () => void) {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
}
/** Call from the click itself, so the browser lets audio start. */
export function setSound(on: boolean) {
  try {
    if (on) localStorage.setItem(KEY, "on");
    else localStorage.removeItem(KEY);
  } catch { /* storage blocked: the choice lasts for this page */ }
  if (!on) stopAll();
  listeners.forEach((l) => l());
  if (on) play("arrive");
}

let ctx: AudioContext | null = null;
const playing = new Set<() => void>();
export function stopAll() {
  [...playing].forEach((stop) => stop());
}

const silent = () => {};

/** Plays a cue if sound is on. Returns a function that fades it out at once. */
export function play(cue: Cue, o: { ms?: number; up?: boolean } = {}): () => void {
  if (typeof window === "undefined" || !soundOn() || document.hidden) return silent;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
    return make(ctx, cue, (o.ms ?? 1100) / 1000, Boolean(o.up));
  } catch {
    return silent; // audio is an extra: never let it break a click
  }
}

function make(ac: AudioContext, cue: Cue, length: number, up: boolean): () => void {
  const now = ac.currentTime + 0.005, out = ac.createGain(), sources: AudioScheduledSourceNode[] = [];
  out.gain.value = 0.16;
  out.connect(ac.destination);
  let end = now;

  const tone = (from: number, to: number, at: number, secs: number, level: number, rise = 0.008, type: OscillatorType = "sine") => {
    const osc = ac.createOscillator(), g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, now + at);
    osc.frequency.exponentialRampToValueAtTime(to, now + at + secs);
    g.gain.setValueAtTime(0.0001, now + at);
    g.gain.exponentialRampToValueAtTime(level, now + at + rise);
    g.gain.exponentialRampToValueAtTime(0.0001, now + at + secs);
    osc.connect(g).connect(out);
    osc.start(now + at);
    osc.stop(now + at + secs + 0.02);
    sources.push(osc);
    end = Math.max(end, now + at + secs + 0.02);
  };
  const air = (secs: number, level: number, low: number, high: number) => {
    const buffer = ac.createBuffer(1, Math.ceil(ac.sampleRate * secs), ac.sampleRate), data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource(), band = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = buffer;
    band.type = "bandpass";
    band.Q.value = 0.9;
    band.frequency.setValueAtTime(low, now);
    band.frequency.exponentialRampToValueAtTime(high, now + secs * 0.55);
    band.frequency.exponentialRampToValueAtTime(low * 1.3, now + secs);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(level, now + secs * 0.5);
    g.gain.exponentialRampToValueAtTime(0.0001, now + secs);
    src.connect(band).connect(g).connect(out);
    src.start(now);
    sources.push(src);
    end = Math.max(end, now + secs);
  };

  if (cue === "select") {
    tone(988, 988, 0, 0.22, 0.32);
    tone(1976, 1976, 0, 0.1, 0.08);
  } else if (cue === "enter") {
    tone(147, 220, 0, 0.75, 0.4, 0.25);
    tone(294, 440, 0.04, 0.7, 0.14, 0.25);
    air(0.7, 0.12, 300, 1400);
  } else if (cue === "travel") {
    air(length, 0.34, 260, 2100);
    tone(up ? 98 : 196, up ? 196 : 98, 0, length, 0.34, length * 0.35);
  } else {
    tone(659, 659, 0, 0.7, 0.3);
    tone(988, 988, 0.07, 0.8, 0.22);
    tone(330, 330, 0, 0.6, 0.12, 0.03);
  }

  let done = false;
  const stop = () => {
    if (done) return;
    done = true;
    playing.delete(stop);
    const t = ac.currentTime;
    out.gain.cancelScheduledValues(t);
    out.gain.setValueAtTime(out.gain.value, t);
    out.gain.linearRampToValueAtTime(0, t + 0.06);
    for (const s of sources) {
      try {
        s.stop(t + 0.07);
      } catch { /* already finished */ }
    }
    window.setTimeout(() => out.disconnect(), 120);
  };
  playing.add(stop);
  sources[sources.length - 1].addEventListener("ended", () => {
    if (ac.currentTime >= end - 0.05) stop();
  });
  return stop;
}
