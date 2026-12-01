/**
 * The AI agent's bansuri tune: the owner's chosen real recording,
 * "Morning Sunshine Flute Music, Basuri ki Dhun" played by Mitra
 * Magar — a 30-second loop cut from it lives at
 * public/audio/bansuri.mp3. It loops continuously while the agent
 * is on and only stops when the agent stops (the "stop" phrase,
 * the mic tap, or the panel/page closing). A small header button
 * mutes it (the choice is remembered); while a spoken reply plays
 * the tune ducks to a whisper so the words stay clear, then comes
 * back up. Playback only ever starts from a user tap (the
 * floating button), which is what browsers require for sound.
 */

const BASE_VOLUME = 0.55;
const DUCK_VOLUME = 0.13;
const MUTE_KEY = 'sh-flute-muted';

let audio = null;
let muted = (() => {
  try { return localStorage.getItem(MUTE_KEY) === 'on'; } catch { return false; }
})();

function ensureAudio() {
  if (audio || typeof Audio === 'undefined') return audio;
  audio = new Audio('/audio/bansuri.mp3');
  audio.loop = true;
  audio.preload = 'auto';
  audio.volume = BASE_VOLUME;
  audio.muted = muted;
  return audio;
}

export function startFlute() {
  try {
    const a = ensureAudio();
    if (!a) return false;
    a.muted = muted;
    if (a.paused) {
      const p = a.play();
      if (p && typeof p.catch === 'function') p.catch(() => { /* autoplay guard */ });
    }
    return true;
  } catch {
    return false;
  }
}

export function stopFlute() {
  try {
    if (audio && !audio.paused) audio.pause();
  } catch { /* noop */ }
}

export function isFlutePlaying() {
  try {
    return !!audio && !audio.paused;
  } catch {
    return false;
  }
}

export function setFluteMuted(next) {
  muted = !!next;
  try { localStorage.setItem(MUTE_KEY, muted ? 'on' : 'off'); } catch { /* noop */ }
  try { if (audio) audio.muted = muted; } catch { /* noop */ }
  return muted;
}

export function isFluteMuted() {
  return muted;
}

/** Lower the tune under the agent's spoken reply, restore after. */
export function duckFlute(on) {
  try {
    if (audio) audio.volume = on ? DUCK_VOLUME : BASE_VOLUME;
  } catch { /* noop */ }
}

export default startFlute;
