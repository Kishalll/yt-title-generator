// Cassette sounds, generated in the browser so there are no audio files to load or license.
// Every play function must first be called from a click or key press, or the browser stays silent.

const STORAGE_KEY = "mixtape-muted";
const listeners = new Set<() => void>();
let muted: boolean | undefined;
let audio: { ctx: AudioContext; out: GainNode; noise: AudioBuffer } | undefined;
let tape: { source: AudioBufferSourceNode; hum: OscillatorNode; gain: GainNode } | undefined;

export function isMuted() {
  if (muted === undefined) {
    try {
      muted = localStorage.getItem(STORAGE_KEY) === "true";
    } catch {
      muted = false; // storage can be blocked
    }
  }
  return muted;
}

export function setMuted(value: boolean) {
  muted = value;
  try {
    localStorage.setItem(STORAGE_KEY, String(value));
  } catch {}
  // Turning the volume down, rather than stopping, lets the tape carry on when sound comes back.
  audio?.out.gain.setTargetAtTime(value ? 0 : 1, audio.ctx.currentTime, 0.02);
  listeners.forEach((listener) => listener());
}

export function onMutedChange(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Audio takes up to half a second to start, so call this on the first tap or key press of any kind. */
export function warmUp() {
  start();
}

function start() {
  if (!audio) {
    const ctx = new AudioContext();
    const out = new GainNode(ctx, { gain: isMuted() ? 0 : 1 });
    out.connect(ctx.destination);
    const noise = new AudioBuffer({ length: ctx.sampleRate * 2, sampleRate: ctx.sampleRate });
    const samples = noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    audio = { ctx, out, noise };
  }
  if (audio.ctx.state !== "running") void audio.ctx.resume().catch(() => {});
  return audio;
}

/** A short burst of filtered noise: clicks, paper and pen strokes. */
function rustle(after: number, length: number, volume: number, from: number, to = from, attack = 0.003) {
  const { ctx, out, noise } = start();
  const t = ctx.currentTime + after;
  const source = new AudioBufferSourceNode(ctx, { buffer: noise, loop: true });
  const filter = new BiquadFilterNode(ctx, { type: "bandpass", frequency: from, Q: 0.9 });
  const gain = new GainNode(ctx, { gain: 0 });
  filter.frequency.setValueAtTime(from, t);
  filter.frequency.exponentialRampToValueAtTime(to, t + length);
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(volume, t + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  source.connect(filter).connect(gain).connect(out);
  source.start(t, Math.random());
  source.stop(t + length);
}

/** A low thud with a falling pitch: plastic and metal parts landing. */
function thud(after: number, length: number, volume: number, pitch: number) {
  const { ctx, out } = start();
  const t = ctx.currentTime + after;
  const tone = new OscillatorNode(ctx, { frequency: pitch });
  const gain = new GainNode(ctx, { gain: 0 });
  tone.frequency.setValueAtTime(pitch, t);
  tone.frequency.exponentialRampToValueAtTime(pitch / 3, t + length);
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  tone.connect(gain).connect(out);
  tone.start(t);
  tone.stop(t + length);
}

export function playPick() {
  rustle(0, 0.03, 0.35, 3200);
  thud(0, 0.04, 0.1, 700);
}

/** Four rising notes over a rustle of paper. */
export function playCelebration() {
  const { ctx, out } = start();
  [523, 659, 784, 1047].forEach((pitch, i, notes) => {
    const t = ctx.currentTime + 0.1 + i * 0.11;
    const length = i === notes.length - 1 ? 0.9 : 0.3;
    const tone = new OscillatorNode(ctx, { type: "triangle", frequency: pitch });
    const gain = new GainNode(ctx, { gain: 0 });
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.22, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
    tone.connect(gain).connect(out);
    tone.start(t);
    tone.stop(t + length);
  });
  rustle(0.05, 0.9, 0.16, 2400, 4200, 0.1);
}

/** Two clacks: the cassette turning over, then landing. */
export function playFlip() {
  rustle(0, 0.05, 0.4, 2200);
  thud(0, 0.07, 0.25, 320);
  rustle(0.3, 0.06, 0.6, 1800);
  thud(0.3, 0.1, 0.4, 240);
}

/** The key clunks down, then the tape starts to run. */
export function startTape() {
  thud(0, 0.18, 0.7, 170);
  rustle(0, 0.05, 0.7, 1500);
  const { ctx, out, noise } = start();
  stopTape();
  const t = ctx.currentTime + 0.15;
  const source = new AudioBufferSourceNode(ctx, { buffer: noise, loop: true });
  const filter = new BiquadFilterNode(ctx, { type: "lowpass", frequency: 1100 });
  const hum = new OscillatorNode(ctx, { type: "triangle", frequency: 96 });
  const gain = new GainNode(ctx, { gain: 0 });
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(0.16, t + 0.4);
  source.connect(filter).connect(gain);
  hum.connect(new GainNode(ctx, { gain: 0.35 })).connect(gain);
  gain.connect(out);
  source.start(t);
  hum.start(t);
  tape = { source, hum, gain };
}

/** Runs the tape down and lets the key spring back up. A failed run winds down more slowly. */
export function stopTape(failed = false) {
  if (!tape) return;
  const { ctx } = start();
  const t = ctx.currentTime;
  const length = failed ? 0.8 : 0.2;
  const { source, hum, gain } = tape;
  tape = undefined;
  for (const [param, end] of [[source.playbackRate, 0.1], [hum.frequency, 18]] as const) {
    param.setValueAtTime(param.value, t);
    param.exponentialRampToValueAtTime(end, t + length);
  }
  gain.gain.cancelAndHoldAtTime?.(t); // missing in Firefox, where the next line is enough
  gain.gain.setTargetAtTime(0, t + length / 2, length / 6);
  source.stop(t + length + 0.1);
  hum.stop(t + length + 0.1);
  thud(failed ? length : 0, 0.08, 0.35, 260);
  rustle(failed ? length : 0, 0.04, 0.4, 2000);
}

export function playCardSlide() {
  rustle(0, 0.6, 0.22, 700, 2600, 0.25);
}

/** Pen strokes for one title. Times are in milliseconds. */
export function playPen(delay: number, length: number) {
  for (let at = 0; at < length - 60; at += 70 + Math.random() * 50) {
    rustle((delay + at) / 1000, 0.05 + Math.random() * 0.04, 0.1 + Math.random() * 0.08, 3000 + Math.random() * 1500, 4200, 0.015);
  }
}
