// Synthesised sound, no files: engine rumble, the scan ping, the discovery chime and impact thuds.

let ctx = null;
let engine = null;

export function wakeAudio() {
  if (ctx) return;
  try {
    ctx = new AudioContext();
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 220;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start();
    engine = { gain, filter };
  } catch {
    ctx = null;
  }
}

export function setEngine(level, boost) {
  if (!ctx || !engine) return;
  engine.gain.gain.setTargetAtTime(level * 0.16, ctx.currentTime, 0.06);
  engine.filter.frequency.setTargetAtTime(boost ? 520 : 240, ctx.currentTime, 0.1);
}

function tone(freq, start, dur, type = 'sine', vol = 0.12, slideTo = null) {
  if (!ctx) return;
  const t = ctx.currentTime + start;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t); osc.stop(t + dur + 0.05);
}

export const sfx = {
  scan: () => { tone(1200, 0, 0.5, 'sine', 0.08, 300); tone(600, 0.05, 0.9, 'triangle', 0.04, 1800); },
  ping: () => tone(1760, 0, 0.18, 'sine', 0.05),
  discovery: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.7, 'triangle', 0.09)),
  farwake: () => [392, 523, 659, 784, 988, 1175].forEach((f, i) => tone(f, i * 0.14, 1.4, 'sine', 0.08)),
  impact: () => tone(110, 0, 0.35, 'sawtooth', 0.14, 40),
  warn: () => tone(440, 0, 0.15, 'square', 0.04),
  jump: () => tone(200, 0, 1.0, 'sine', 0.12, 1600),
};
