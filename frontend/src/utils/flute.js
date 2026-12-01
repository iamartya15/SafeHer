// A soft bansuri (Indian bamboo flute) tune, synthesized live with
// WebAudio: no audio file, no licence issues. A gentle phrase in a
// Yaman-like scale loops with pauses until stopped. Used when the
// user taps the Krishna avatar in the AI panel or the AI page.
// Fully guarded: on browsers without WebAudio nothing happens.

let ctx = null;
let master = null;
let timer = null;
let playing = false;
let stepIdx = 0;
let onceTimers = [];

const SA = 293.66; // D4
const RATIO = { Sa: 1, Re: 9 / 8, Ga: 5 / 4, Ma: 45 / 32, Pa: 3 / 2, Dha: 5 / 3, Ni: 15 / 8, Sa2: 2, PaL: 3 / 4, NiL: 15 / 16 };
// [note, beats] — a slow, singable phrase with rests (note null = rest)
const PHRASE = [
  ['NiL', 1], ['Sa', 1], ['Re', 1], ['Ga', 1.5], ['Re', 0.5], ['Sa', 1], [null, 0.5],
  ['Ga', 1], ['Ma', 1], ['Pa', 1.5], ['Ma', 0.5], ['Ga', 1], [null, 0.5],
  ['Pa', 1], ['Dha', 1], ['Sa2', 2], ['Dha', 0.5], ['Pa', 0.5], [null, 0.5],
  ['Sa2', 1], ['Ni', 0.5], ['Dha', 0.5], ['Pa', 1], ['Ma', 1], ['Ga', 0.5], ['Ma', 0.5],
  ['Pa', 0.5], ['Ma', 0.5], ['Ga', 1], ['Re', 1], ['Ga', 0.5], ['Re', 0.5], ['Sa', 2.5], [null, 1.5],
];
const BEAT = 0.4;

function noteOn(freq, t, dur) {
  const o1 = ctx.createOscillator();
  o1.type = 'sine';
  o1.frequency.value = freq;
  const o2 = ctx.createOscillator();
  o2.type = 'sine';
  o2.frequency.value = freq * 2;
  const g = ctx.createGain();
  const g2 = ctx.createGain();
  g2.gain.value = 0.18;
  // breath noise
  const nb = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
  const data = nb.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  const noise = ctx.createBufferSource();
  noise.buffer = nb;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = freq;
  bp.Q.value = 1.1;
  const ng = ctx.createGain();
  ng.gain.value = 0.05;
  // vibrato, fading in after the attack
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 5.1;
  const lfoG = ctx.createGain();
  lfoG.gain.setValueAtTime(0, t);
  lfoG.gain.linearRampToValueAtTime(freq * 0.006, t + Math.min(0.35, dur * 0.5));
  lfo.connect(lfoG);
  lfoG.connect(o1.frequency);
  lfoG.connect(o2.frequency);
  // envelope
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.9, t + 0.07);
  g.gain.setValueAtTime(0.9, t + Math.max(0.07, dur - 0.12));
  g.gain.linearRampToValueAtTime(0, t + dur);
  o1.connect(g);
  o2.connect(g2);
  g2.connect(g);
  noise.connect(bp);
  bp.connect(ng);
  ng.connect(g);
  g.connect(master);
  o1.start(t); o2.start(t); noise.start(t); lfo.start(t);
  const stopAt = t + dur + 0.05;
  o1.stop(stopAt); o2.stop(stopAt); noise.stop(stopAt); lfo.stop(stopAt);
}

function scheduleStep() {
  if (!playing || !ctx) return;
  const [note, beats] = PHRASE[stepIdx % PHRASE.length];
  stepIdx += 1;
  const dur = beats * BEAT;
  if (note) noteOn(SA * RATIO[note], ctx.currentTime + 0.03, dur);
  timer = setTimeout(scheduleStep, dur * 1000);
}

export function startFlute() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    if (!ctx) {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.16;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    if (playing) return true;
    playing = true;
    stepIdx = 0;
    scheduleStep();
    return true;
  } catch {
    return false;
  }
}

export function stopFlute() {
  playing = false;
  if (timer) { clearTimeout(timer); timer = null; }
  onceTimers.forEach((id) => clearTimeout(id));
  onceTimers = [];
  try { if (ctx && ctx.state === 'running') ctx.suspend(); } catch { /* noop */ }
}

// Play just the opening of the phrase once (a short welcome), then
// call onDone. stopFlute() cancels it, including the callback.
export function playFluteOnce(onDone) {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { if (onDone) onDone(); return false; }
    if (!ctx) {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.16;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    stopFlute();
    playing = true;
    let t = ctx.currentTime + 0.05;
    let total = 0;
    for (const [note, beats] of PHRASE.slice(0, 6)) {
      const dur = beats * BEAT;
      if (note) noteOn(SA * RATIO[note], t, dur);
      t += dur;
      total += dur;
    }
    const id = setTimeout(() => {
      playing = false;
      try { if (ctx && ctx.state === 'running') ctx.suspend(); } catch { /* noop */ }
      if (onDone) onDone();
    }, (total + 0.3) * 1000);
    onceTimers.push(id);
    return true;
  } catch {
    if (onDone) onDone();
    return false;
  }
}

export function isFlutePlaying() {
  return playing;
}
